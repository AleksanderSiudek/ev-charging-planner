package com.energymix.model.api;

// Jedno źródło energii z API, np. {"fuel": "wind", "perc": 29.1}
public record FuelMix(String fuel, double perc) {}
