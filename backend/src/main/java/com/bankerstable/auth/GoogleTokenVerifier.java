package com.bankerstable.auth;

import com.bankerstable.config.AppProperties;
import com.google.api.client.googleapis.auth.oauth2.GoogleIdToken;
import com.google.api.client.googleapis.auth.oauth2.GoogleIdTokenVerifier;
import com.google.api.client.http.javanet.NetHttpTransport;
import com.google.api.client.json.gson.GsonFactory;
import com.bankerstable.web.ApiException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.security.GeneralSecurityException;
import java.util.Collections;

/** Verifies a Google ID token's signature, issuer, audience and expiry against Google's public keys. */
@Service
public class GoogleTokenVerifier {

    private final AppProperties props;
    private volatile GoogleIdTokenVerifier verifier;

    public GoogleTokenVerifier(AppProperties props) {
        this.props = props;
    }

    public record GoogleUser(String subject, String email, String name, String pictureUrl) {}

    public GoogleUser verify(String idTokenString) {
        String clientId = props.getGoogle().getClientId();
        if (clientId == null || clientId.isBlank()) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE,
                    "Google sign-in isn't configured on the server. Set GOOGLE_CLIENT_ID, or use dev sign-in.");
        }
        try {
            GoogleIdToken token = verifier(clientId).verify(idTokenString);
            if (token == null) {
                throw new ApiException(HttpStatus.UNAUTHORIZED, "That Google sign-in couldn't be verified. Try again.");
            }
            GoogleIdToken.Payload payload = token.getPayload();
            String name = (String) payload.get("name");
            String picture = (String) payload.get("picture");
            return new GoogleUser(
                    payload.getSubject(),
                    payload.getEmail(),
                    name != null && !name.isBlank() ? name : payload.getEmail(),
                    picture);
        } catch (GeneralSecurityException | java.io.IOException e) {
            throw new ApiException(HttpStatus.BAD_GATEWAY, "Couldn't reach Google to verify the sign-in.");
        }
    }

    private GoogleIdTokenVerifier verifier(String clientId) {
        GoogleIdTokenVerifier local = verifier;
        if (local == null) {
            synchronized (this) {
                if (verifier == null) {
                    verifier = new GoogleIdTokenVerifier.Builder(new NetHttpTransport(), GsonFactory.getDefaultInstance())
                            .setAudience(Collections.singletonList(clientId))
                            .build();
                }
                local = verifier;
            }
        }
        return local;
    }
}
