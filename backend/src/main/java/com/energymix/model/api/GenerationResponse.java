package com.energymix.model.api;

import java.util.List;

// Root of the API response: {"data": [...list of intervals...]}
public record GenerationResponse(List<GenerationPeriod> data) {}
