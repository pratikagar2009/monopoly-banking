package com.bankerstable.web;

import com.bankerstable.security.Auth;
import com.bankerstable.security.AuthPrincipal;
import com.bankerstable.service.GameService;
import com.bankerstable.web.dto.*;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/games")
public class GameController {

    private final GameService gameService;

    public GameController(GameService gameService) {
        this.gameService = gameService;
    }

    @GetMapping
    public List<GameDto> myGames(@Auth AuthPrincipal principal) {
        return gameService.myGames(principal);
    }

    @PostMapping
    public GameStateDto create(@Auth AuthPrincipal principal, @RequestBody(required = false) CreateGameRequest request) {
        return gameService.createGame(principal,
                request == null ? new CreateGameRequest(null, null, null, null, null, null, null) : request);
    }

    @PostMapping("/join")
    public GameStateDto join(@Auth AuthPrincipal principal, @Valid @RequestBody JoinGameRequest request) {
        return gameService.joinGame(principal, request);
    }

    @GetMapping("/{code}")
    public GameStateDto state(@Auth AuthPrincipal principal, @PathVariable String code) {
        return gameService.stateByCode(principal, code);
    }

    @PostMapping("/{code}/transfers")
    public GameStateDto transfer(@Auth AuthPrincipal principal, @PathVariable String code,
                                 @Valid @RequestBody TransferRequest request) {
        return gameService.transfer(principal, code, request);
    }

    @PostMapping("/{code}/players/{playerId}/pass-go")
    public GameStateDto passGo(@Auth AuthPrincipal principal, @PathVariable String code, @PathVariable String playerId) {
        return gameService.passGo(principal, code, GameService.uuid(playerId, "player id"));
    }

    @PostMapping("/{code}/players/{playerId}/bankrupt")
    public GameStateDto bankrupt(@Auth AuthPrincipal principal, @PathVariable String code,
                                 @PathVariable String playerId,
                                 @RequestParam(defaultValue = "true") boolean value) {
        return gameService.setBankrupt(principal, code, GameService.uuid(playerId, "player id"), value);
    }

    @PostMapping("/{code}/free-parking/{playerId}")
    public GameStateDto freeParking(@Auth AuthPrincipal principal, @PathVariable String code,
                                    @PathVariable String playerId) {
        return gameService.collectFreeParking(principal, code, GameService.uuid(playerId, "player id"));
    }

    @PostMapping("/{code}/transactions/{txnId}/undo")
    public GameStateDto undo(@Auth AuthPrincipal principal, @PathVariable String code, @PathVariable String txnId) {
        return gameService.undo(principal, code, GameService.uuid(txnId, "transaction id"));
    }

    @PostMapping("/{code}/end")
    public GameStateDto end(@Auth AuthPrincipal principal, @PathVariable String code) {
        return gameService.endGame(principal, code);
    }
}
