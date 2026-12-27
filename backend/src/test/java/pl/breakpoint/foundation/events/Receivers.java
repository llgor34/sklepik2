package pl.breakpoint.foundation.events;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import org.springframework.modulith.events.ApplicationModuleListener;
import pl.breakpoint.foundation.contracts.SaleCompleted;
import pl.breakpoint.foundation.contracts.SaleCorrected;

/**
 * Two receivers as modules would write them. Without a stereotype, so that only the tests that
 * import them have them.
 */
final class Receivers {

  static final String PERSONAL_DATA = "anna.nowak@example.test";

  enum Mode {
    WORK,
    FAIL,
    HANG
  }

  static volatile Mode mode = Mode.WORK;
  static CountDownLatch release = new CountDownLatch(0);

  private Receivers() {}

  static void reset(Mode fragileMode) {
    mode = fragileMode;
    release = new CountDownLatch(1);
  }

  static class Healthy {
    private final List<SaleCompleted> received = new CopyOnWriteArrayList<>();

    // Read through methods: the bean is a proxy, whose own fields stay empty.
    List<SaleCompleted> received() {
      return received;
    }

    @ApplicationModuleListener
    void on(SaleCompleted event) {
      received.add(event);
    }
  }

  static class Fragile {
    private final List<Object> attempts = new CopyOnWriteArrayList<>();
    private final List<Object> handled = new CopyOnWriteArrayList<>();

    List<Object> attempts() {
      return attempts;
    }

    List<Object> handled() {
      return handled;
    }

    @ApplicationModuleListener
    void on(SaleCompleted event) throws InterruptedException {
      handle(event);
    }

    @ApplicationModuleListener
    void on(SaleCorrected event) throws InterruptedException {
      handle(event);
    }

    private void handle(Object event) throws InterruptedException {
      attempts.add(event);
      if (mode == Mode.FAIL) {
        throw new IllegalStateException(PERSONAL_DATA);
      }
      if (mode == Mode.HANG && !release.await(20, TimeUnit.SECONDS)) {
        throw new IllegalStateException("never released");
      }
      handled.add(event);
    }

    /** What a receiver must do: count each sale id and revision once. */
    List<String> counted() {
      List<String> keys = new ArrayList<>();
      for (Object event : handled) {
        var sale = ((SaleCompleted) event).sale().sale();
        String key = sale.saleId() + "/" + sale.revision();
        if (!keys.contains(key)) {
          keys.add(key);
        }
      }
      return keys;
    }
  }
}
