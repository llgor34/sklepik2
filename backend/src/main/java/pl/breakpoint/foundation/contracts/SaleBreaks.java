package pl.breakpoint.foundation.contracts;

/**
 * The break during which the sale was made and the break the order is picked up in. Each is null
 * when there is none; a null pickup means "now". The whole break is kept because breaks can change.
 */
public record SaleBreaks(ShopBreak sale, ShopBreak pickup) {}
