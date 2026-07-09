package com.energymix.model.api;

// A single fuel source from the API, e.g. {"fuel": "wind", "perc": 29.1}
public record FuelMix(String fuel, double perc) {}
