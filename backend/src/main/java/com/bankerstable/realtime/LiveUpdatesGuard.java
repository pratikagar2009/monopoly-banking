package com.bankerstable.realtime;

import com.bankerstable.repo.PlayerRepository;
import com.bankerstable.security.AuthPrincipal;
import com.bankerstable.security.JwtService;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.MessagingException;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.stereotype.Component;

import java.security.Principal;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Live updates are for people at the table. A device signs in when it connects, may listen only
 * to a table it has a seat at, and may never send: anything it sent would otherwise be passed on
 * to every other screen as if it came from the bank. Throwing closes the connection.
 */
@Component
public class LiveUpdatesGuard implements ChannelInterceptor {

    /** Exactly one table. The broker would treat * and ** as "all of them". */
    private static final Pattern ONE_TABLE = Pattern.compile(Pattern.quote(GameBroadcaster.TOPIC) + "([A-Z0-9]{4,6})");

    private final JwtService jwtService;
    private final PlayerRepository players;

    public LiveUpdatesGuard(JwtService jwtService, PlayerRepository players) {
        this.jwtService = jwtService;
        this.players = players;
    }

    private record SignedIn(AuthPrincipal user) implements Principal {
        @Override
        public String getName() {
            return user.userId().toString();
        }
    }

    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {
        StompHeaderAccessor frame = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
        if (frame == null || frame.getCommand() == null) {
            return message;   // heartbeats
        }
        StompCommand command = frame.getCommand();
        switch (command) {
            case CONNECT, STOMP -> frame.setUser(new SignedIn(signIn(frame)));
            case SUBSCRIBE -> requireSeat(frame);
            case UNSUBSCRIBE, DISCONNECT -> { }
            default -> throw new MessagingException("This connection only listens.");
        }
        return message;
    }

    private AuthPrincipal signIn(StompHeaderAccessor frame) {
        AuthPrincipal user = jwtService.fromHeader(frame.getFirstNativeHeader("Authorization"));
        if (user == null) {
            throw new MessagingException("Sign in to get live updates.");
        }
        return user;
    }

    private void requireSeat(StompHeaderAccessor frame) {
        Matcher table = ONE_TABLE.matcher(String.valueOf(frame.getDestination()));
        boolean allowed = frame.getUser() instanceof SignedIn signedIn
                && table.matches()
                && players.isSeated(table.group(1), signedIn.user().userId());
        if (!allowed) {
            throw new MessagingException("You aren't seated at that table.");
        }
    }
}
