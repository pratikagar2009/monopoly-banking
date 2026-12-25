package com.bankerstable.service;

import com.bankerstable.model.*;
import com.bankerstable.money.MoneyCatalog;
import com.bankerstable.realtime.GameBroadcaster;
import com.bankerstable.repo.*;
import com.bankerstable.security.AuthPrincipal;
import com.bankerstable.web.ApiException;
import com.bankerstable.web.dto.TransferRequest;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/** The rules of the bank, without a database. scripts/abuse_check.py covers the real thing. */
class GameServiceTest {

    private final GameRepository games = mock(GameRepository.class);
    private final PlayerRepository players = mock(PlayerRepository.class);
    private final TxnRepository txns = mock(TxnRepository.class);
    private final List<Txn> written = new ArrayList<>();
    private final GameService service = new GameService(games, players, txns, mock(AppUserRepository.class),
            new Ledger(txns), mock(GameBroadcaster.class), mock(MoneyCatalog.class));

    private final Game game = new Game();
    private final Player banker = player("Asha", "AAAA", 1000, true);
    private final Player rohit = player("Rohit", "RRRR", 1000, false);
    private final Player meera = player("Meera", "MMMM", 1000, false);

    @BeforeEach
    void setTheTable() {
        game.setId(UUID.randomUUID());
        game.setCode("ABCD");
        game.setName("Test");
        game.setBankBalance(10_000);
        game.setPassGoAmount(200);
        game.setBankerUserId(banker.getUserId());
        when(games.findWithLockByCode("ABCD")).thenReturn(Optional.of(game));
        when(players.findByGameIdOrderByJoinedAtAsc(game.getId())).thenReturn(List.of(banker, rohit, meera));
        when(txns.save(any())).thenAnswer(call -> {
            Txn txn = call.getArgument(0);
            written.add(txn);
            when(txns.findById(txn.getId())).thenReturn(Optional.of(txn));
            return txn;
        });
    }

    private static Player player(String name, String payCode, long balance, boolean isBanker) {
        Player p = new Player();
        p.setId(UUID.randomUUID());
        p.setUserId(UUID.randomUUID());
        p.setDisplayName(name);
        p.setPayCode(payCode);
        p.setBalance(balance);
        p.setBanker(isBanker);
        return p;
    }

    private static AuthPrincipal as(Player p) {
        return new AuthPrincipal(p.getUserId(), null, p.getDisplayName());
    }

    private void pay(Player actor, String from, String to, long amount, String reason) {
        service.transfer(as(actor), "abcd", new TransferRequest(from, to, amount, reason, null));
    }

    private long total() {
        return banker.getBalance() + rohit.getBalance() + meera.getBalance() + game.getBankBalance() + game.getFreeParkingPot();
    }

    @Test
    void aPlayerPaysFromTheirOwnWalletByPayCode() {
        pay(rohit, rohit.getId().toString(), "mmmm", 300, "RENT");
        assertThat(rohit.getBalance()).isEqualTo(700);
        assertThat(meera.getBalance()).isEqualTo(1300);
        assertThat(written).singleElement().satisfies(t -> assertThat(t.getReason()).isEqualTo(TxnReason.RENT));
        assertThat(total()).isEqualTo(13_000);
    }

    @Test
    void aPlayerCannotSpendAnyoneElsesMoneyOrMoreThanTheyHave() {
        assertThatThrownBy(() -> pay(rohit, "MMMM", "RRRR", 1, null)).hasMessageContaining("your own wallet");
        assertThatThrownBy(() -> pay(rohit, "BANK", "RRRR", 1, null)).hasMessageContaining("your own wallet");
        assertThatThrownBy(() -> pay(rohit, "RRRR", "MMMM", 1001, null)).hasMessageContaining("only has");
        assertThatThrownBy(() -> pay(rohit, "RRRR", "RRRR", 1, null)).hasMessageContaining("two different sides");
        assertThatThrownBy(() -> pay(rohit, "RRRR", "MMMM", -5, null)).hasMessageContaining("above zero");
        assertThat(written).isEmpty();
        assertThat(total()).isEqualTo(13_000);
    }

    @Test
    void aPaymentCannotPoseAsOneOfTheBanksOwnEntries() {
        pay(rohit, "RRRR", "MMMM", 1, "REVERSAL");
        assertThat(written.get(0).getReason()).isEqualTo(TxnReason.TRANSFER);
    }

    @Test
    void onlyTheBankerHandsOutGoMoney() {
        assertThatThrownBy(() -> service.passGo(as(rohit), "ABCD", rohit.getId())).isInstanceOf(ApiException.class);
        service.passGo(as(banker), "ABCD", rohit.getId());
        assertThat(rohit.getBalance()).isEqualTo(1200);
        assertThat(game.getBankBalance()).isEqualTo(9_800);
    }

    @Test
    void undoReturnsTheMoneyOnce() {
        pay(rohit, "RRRR", "MMMM", 300, null);
        UUID payment = written.get(0).getId();
        service.undo(as(banker), "ABCD", payment);
        assertThat(rohit.getBalance()).isEqualTo(1000);
        assertThat(written).hasSize(2);
        assertThatThrownBy(() -> service.undo(as(banker), "ABCD", payment)).hasMessageContaining("already been undone");
        assertThatThrownBy(() -> service.undo(as(banker), "ABCD", written.get(1).getId())).hasMessageContaining("can't be undone");
    }

    @Test
    void theFreeParkingPotPaysOutInFull() {
        pay(rohit, "RRRR", "FREE_PARKING", 250, "TAX");
        service.collectFreeParking(as(banker), "ABCD", meera.getId());
        assertThat(meera.getBalance()).isEqualTo(1250);
        assertThat(game.getFreeParkingPot()).isZero();
        assertThatThrownBy(() -> service.collectFreeParking(as(banker), "ABCD", meera.getId())).hasMessageContaining("empty");
    }

    @Test
    void noMoneyMovesOnceTheGameHasEnded() {
        pay(rohit, "RRRR", "MMMM", 300, null);
        service.endGame(as(banker), "ABCD");
        assertThatThrownBy(() -> pay(rohit, "RRRR", "MMMM", 1, null)).hasMessageContaining("finished");
        assertThatThrownBy(() -> service.undo(as(banker), "ABCD", written.get(0).getId())).hasMessageContaining("finished");
        assertThatThrownBy(() -> service.passGo(as(banker), "ABCD", rohit.getId())).hasMessageContaining("finished");
        assertThatThrownBy(() -> service.setBankrupt(as(banker), "ABCD", rohit.getId(), true)).hasMessageContaining("finished");
    }
}
