package com.energymix.model.api;

import java.util.List;

// Korzeń odpowiedzi API: {"data": [...lista interwałów...]}
public record GenerationResponse(List<GenerationPeriod> data) {}
