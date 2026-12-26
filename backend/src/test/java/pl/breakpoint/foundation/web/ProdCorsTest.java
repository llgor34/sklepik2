package pl.breakpoint.foundation.web;

import org.springframework.test.context.ActiveProfiles;

@ActiveProfiles("prod")
class ProdCorsTest extends AbstractClosedCorsTest {}
