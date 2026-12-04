package com.energymix.model.api;

import com.energymix.model.FuelType;

// A single fuel source from the API, e.g. {"fuel": "wind", "perc": 29.1}
public record FuelMix(FuelType fuel, double perc) {}
