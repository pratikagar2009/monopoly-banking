package com.bankerstable.money;

import com.bankerstable.config.AppProperties;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.io.ResourceLoader;
import org.springframework.stereotype.Component;

import java.io.InputStream;

/**
 * Reads the money file once at boot. It seeds nothing into the database: a table's own
 * currency, starting cash and GO amount are copied onto the game row when it is created,
 * so changing this file never rewrites a table that is already being played.
 */
@Component
public class MoneyCatalog implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(MoneyCatalog.class);

    private final AppProperties props;
    private final ResourceLoader resources;
    private final ObjectMapper mapper;
    private volatile MoneySet moneySet;

    public MoneyCatalog(AppProperties props, ResourceLoader resources, ObjectMapper mapper) {
        this.props = props;
        this.resources = resources;
        this.mapper = mapper;
    }

    public MoneySet moneySet() {
        MoneySet current = moneySet;
        if (current == null) {
            current = load();
            moneySet = current;
        }
        return current;
    }

    @Override
    public void run(ApplicationArguments args) {
        MoneySet loaded = load();
        this.moneySet = loaded;
        log.info("Money '{}' loaded: {}{} in the box, {} notes, {}{} dealt to each player",
                loaded.name(), loaded.symbol(), loaded.bankFloat(),
                loaded.denominations() == null ? 0 : loaded.denominations().size(),
                loaded.symbol(), loaded.startingCash());
    }

    private MoneySet load() {
        String location = props.getMoneyResource();
        try (InputStream in = resources.getResource(location).getInputStream()) {
            return mapper.readValue(in, MoneySet.class);
        } catch (Exception e) {
            throw new IllegalStateException("Could not read the money file at " + location, e);
        }
    }
}
