package com.bankerstable.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

@Component
@ConfigurationProperties(prefix = "app")
public class AppProperties {

    private String corsOrigins = "http://localhost:5173";
    /** The money new tables are dealt from. Point this at another file to change currency. */
    private String moneyResource = "classpath:money/standard.json";
    private boolean devLoginEnabled = true;
    /** A header the proxy in front always overwrites with the caller's address. Blank when there is no proxy. */
    private String clientIpHeader = "";
    private Jwt jwt = new Jwt();
    private Google google = new Google();

    public static class Jwt {
        private String secret = "dev-only-secret-change-me-please-32-chars-min";
        private int ttlHours = 72;

        public String getSecret() { return secret; }
        public void setSecret(String secret) { this.secret = secret; }
        public int getTtlHours() { return ttlHours; }
        public void setTtlHours(int ttlHours) { this.ttlHours = ttlHours; }
    }

    public static class Google {
        private String clientId = "";

        public String getClientId() { return clientId; }
        public void setClientId(String clientId) { this.clientId = clientId; }
    }

    public String[] corsOriginArray() {
        return corsOrigins.split("\\s*,\\s*");
    }

    public String getMoneyResource() { return moneyResource; }
    public void setMoneyResource(String moneyResource) { this.moneyResource = moneyResource; }
    public String getCorsOrigins() { return corsOrigins; }
    public void setCorsOrigins(String corsOrigins) { this.corsOrigins = corsOrigins; }
    public boolean isDevLoginEnabled() { return devLoginEnabled; }
    public void setDevLoginEnabled(boolean devLoginEnabled) { this.devLoginEnabled = devLoginEnabled; }
    public String getClientIpHeader() { return clientIpHeader; }
    public void setClientIpHeader(String clientIpHeader) { this.clientIpHeader = clientIpHeader; }
    public Jwt getJwt() { return jwt; }
    public void setJwt(Jwt jwt) { this.jwt = jwt; }
    public Google getGoogle() { return google; }
    public void setGoogle(Google google) { this.google = google; }
}
