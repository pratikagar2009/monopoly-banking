package com.bankerstable.web.dto;

import java.util.List;

/**
 * The whole game, shipped to every device. It is viewer-agnostic on purpose: the same payload
 * is returned by REST and pushed over the websocket, and each client finds itself in {@code players}.
 */
public record GameStateDto(
        GameDto game,
        List<PlayerDto> players,
        List<TxnDto> transactions) {}
