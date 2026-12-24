package com.bankerstable.realtime;

import com.bankerstable.web.dto.GameStateDto;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Component;

@Component
public class GameBroadcaster {

    private final SimpMessagingTemplate messaging;

    public GameBroadcaster(SimpMessagingTemplate messaging) {
        this.messaging = messaging;
    }

    public void publish(GameStateDto state) {
        messaging.convertAndSend("/topic/game/" + state.game().code(), state);
    }
}
