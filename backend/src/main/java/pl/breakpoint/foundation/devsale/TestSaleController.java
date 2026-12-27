package pl.breakpoint.foundation.devsale;

import jakarta.validation.Valid;
import org.springframework.context.annotation.Profile;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import pl.breakpoint.foundation.AnyLoggedInUser;
import pl.breakpoint.foundation.contracts.SaleRef;

/** Dev only, so that modules can be tried out before the till exists. Not part of the contract. */
@RestController
@RequestMapping("/api/v1/dev/test-sales")
@Profile("dev & !prod")
class TestSaleController {

  private final TestSales sales;

  TestSaleController(TestSales sales) {
    this.sales = sales;
  }

  @AnyLoggedInUser
  @PostMapping
  TestSaleResponse send(@Valid @RequestBody TestSaleRequest request) {
    SaleRef sent =
        switch (request.type()) {
          case COMPLETED -> sales.complete();
          case CORRECTED -> sales.correct();
        };
    return new TestSaleResponse(sent.saleId(), sent.revision());
  }
}
