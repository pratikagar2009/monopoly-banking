package com.bankerstable.web;

import com.bankerstable.money.MoneyCatalog;
import com.bankerstable.money.MoneySet;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * The money this server deals in. The client reads its symbol and notes from here, so a new
 * table starts with sensible defaults whatever board is on the floor.
 */
@RestController
@RequestMapping("/api/money")
public class MoneyController {

    private final MoneyCatalog moneySets;

    public MoneyController(MoneyCatalog moneySets) {
        this.moneySets = moneySets;
    }

    @GetMapping
    public Map<String, Object> money() {
        MoneySet set = moneySets.moneySet();
        List<Map<String, Object>> notes = (set.denominations() == null ? List.<MoneySet.Denomination>of() : set.denominations())
                .stream()
                .map(d -> Map.<String, Object>of(
                        "value", d.value(),
                        "count", d.count(),
                        "paper", d.paper(),
                        "ink", d.ink(),
                        "short", d.shortLabel() == null ? String.valueOf(d.value()) : d.shortLabel()))
                .toList();

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("id", set.id());
        body.put("name", set.name());
        body.put("note", set.note());
        body.put("symbol", set.symbol());
        body.put("startingCash", set.startingCash());
        body.put("passGo", set.passGo());
        body.put("bankFloat", set.bankFloat());
        body.put("denominations", notes);
        return body;
    }
}
