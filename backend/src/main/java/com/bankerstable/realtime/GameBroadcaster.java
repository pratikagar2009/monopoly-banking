package com.bankerstable.realtime;

import com.bankerstable.web.dto.GameStateDto;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

@Component
public class GameBroadcaster {

    static final String TOPIC = "/topic/game/";

    private final SimpMessagingTemplate messaging;

    public GameBroadcaster(SimpMessagingTemplate messaging) {
        this.messaging = messaging;
    }

    /** Waits for the commit, so nobody ever sees money that was then rolled back. */
    public void publishAfterCommit(GameStateDto state) {
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                messaging.convertAndSend(TOPIC + state.game().code(), state);
            }
        });
    }
}
