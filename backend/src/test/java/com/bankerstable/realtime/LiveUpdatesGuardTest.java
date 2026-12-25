package com.bankerstable.realtime;

import com.bankerstable.config.AppProperties;
import com.bankerstable.repo.PlayerRepository;
import com.bankerstable.security.JwtService;
import org.junit.jupiter.api.Test;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessagingException;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.MessageBuilder;

import java.security.Principal;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class LiveUpdatesGuardTest {

    private final UUID userId = UUID.randomUUID();
    private final JwtService jwt = new JwtService(new AppProperties());
    private final PlayerRepository players = mock(PlayerRepository.class);
    private final LiveUpdatesGuard guard = new LiveUpdatesGuard(jwt, players);

    private Principal connect(String authorization) {
        StompHeaderAccessor frame = StompHeaderAccessor.create(StompCommand.CONNECT);
        frame.setNativeHeader("Authorization", authorization);
        frame.setLeaveMutable(true);
        send(frame);
        return frame.getUser();
    }

    private void send(StompHeaderAccessor frame) {
        Message<byte[]> message = MessageBuilder.createMessage(new byte[0], frame.getMessageHeaders());
        guard.preSend(message, null);
    }

    private void subscribe(Principal user, String destination) {
        StompHeaderAccessor frame = StompHeaderAccessor.create(StompCommand.SUBSCRIBE);
        frame.setUser(user);
        frame.setDestination(destination);
        send(frame);
    }

    @Test
    void connectingNeedsAValidToken() {
        assertThatThrownBy(() -> connect("Bearer nonsense")).isInstanceOf(MessagingException.class);
        assertThatThrownBy(() -> connect("")).isInstanceOf(MessagingException.class);
    }

    @Test
    void onlySeatedPlayersMayListenAndOnlyToTheirTable() {
        when(players.isSeated("ABCD", userId)).thenReturn(true);
        Principal user = connect("Bearer " + jwt.issue(userId, "a@example.test", "Asha"));

        assertThatCode(() -> subscribe(user, "/topic/game/ABCD")).doesNotThrowAnyException();
        for (String other : new String[]{"/topic/game/WXYZ", "/topic/game/*", "/topic/**", "/topic/game/ABCD/x"}) {
            assertThatThrownBy(() -> subscribe(user, other)).as(other).isInstanceOf(MessagingException.class);
        }
        assertThatThrownBy(() -> subscribe(null, "/topic/game/ABCD")).isInstanceOf(MessagingException.class);
    }

    @Test
    void nobodyMaySend() {
        StompHeaderAccessor frame = StompHeaderAccessor.create(StompCommand.SEND);
        frame.setDestination("/topic/game/ABCD");
        assertThatThrownBy(() -> send(frame)).isInstanceOf(MessagingException.class);
    }
}
