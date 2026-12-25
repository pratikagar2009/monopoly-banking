package com.bankerstable.ratelimit;

import com.bankerstable.config.AppProperties;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;

import static org.assertj.core.api.Assertions.assertThat;

class ClientAddressTest {

    private static String addressWith(String trustedHeader, MockHttpServletRequest request) {
        AppProperties props = new AppProperties();
        props.setClientIpHeader(trustedHeader);
        return new ClientAddress(props).of(request);
    }

    private static MockHttpServletRequest request() {
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.setRemoteAddr("192.0.2.1");
        request.addHeader("X-Forwarded-For", "198.51.100.7");
        request.addHeader("CF-Connecting-IP", "203.0.113.9");
        return request;
    }

    @Test
    void headersAreIgnoredUnlessOneIsTrusted() {
        assertThat(addressWith("", request())).isEqualTo("192.0.2.1");
        assertThat(addressWith("CF-Connecting-IP", request())).isEqualTo("203.0.113.9");
    }

    @Test
    void fallsBackToTheConnectionWhenTheHeaderIsMissing() {
        assertThat(addressWith("True-Client-IP", request())).isEqualTo("192.0.2.1");
    }

    @Test
    void oneIpv6NetworkIsOneCaller() {
        assertThat(ClientAddress.network("2001:db8:1:2:aaaa:bbbb:cccc:dddd"))
                .isEqualTo(ClientAddress.network("2001:DB8:1:2::1"))
                .isNotEqualTo(ClientAddress.network("2001:db8:1:3::1"));
        assertThat(ClientAddress.network("::1")).isEqualTo("0:0:0:0::/64");
    }
}
