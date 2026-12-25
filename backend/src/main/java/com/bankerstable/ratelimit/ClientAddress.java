package com.bankerstable.ratelimit;

import com.bankerstable.config.AppProperties;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.stereotype.Component;

/**
 * Whose allowance an anonymous request comes out of. X-Forwarded-For is never consulted here,
 * because a caller can write anything in it. Behind a proxy, app.client-ip-header names a header
 * the proxy always overwrites; without one, the address of the connection is used.
 */
@Component
class ClientAddress {

    private static final int LONGEST_IP = 45;

    private final String header;

    ClientAddress(AppProperties props) {
        this.header = props.getClientIpHeader();
    }

    String of(HttpServletRequest request) {
        String reported = header.isBlank() ? null : request.getHeader(header);
        boolean usable = reported != null && !reported.isBlank() && reported.length() <= LONGEST_IP;
        return network(usable ? reported.trim() : request.getRemoteAddr());
    }

    /** One IPv6 customer owns a whole /64, so counting single addresses would limit nothing. */
    static String network(String ip) {
        if (!ip.contains(":") || ip.contains(".")) {
            return ip;
        }
        String[] halves = ip.split("::", 2);
        String[] head = halves[0].isEmpty() ? new String[0] : halves[0].split(":");
        StringBuilder prefix = new StringBuilder();
        for (int i = 0; i < 4; i++) {
            prefix.append(i < head.length ? head[i].toLowerCase() : "0").append(':');
        }
        return prefix.append(":/64").toString();
    }
}
