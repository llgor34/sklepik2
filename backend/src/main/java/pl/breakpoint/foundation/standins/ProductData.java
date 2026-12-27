package pl.breakpoint.foundation.standins;

import pl.breakpoint.foundation.contracts.ProductInfo;
import pl.breakpoint.foundation.values.Money;
import pl.breakpoint.foundation.values.Quantity;

record ProductData(ProductInfo info, Money costPerUnit, Quantity stock) {}
