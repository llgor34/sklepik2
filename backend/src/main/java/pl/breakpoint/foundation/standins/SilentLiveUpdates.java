package pl.breakpoint.foundation.standins;

import org.springframework.context.annotation.Fallback;
import org.springframework.stereotype.Component;
import pl.breakpoint.foundation.contracts.LiveUpdates;

/** Nobody listens until task 4.1, so in every profile. */
@Component
@Fallback
class SilentLiveUpdates implements LiveUpdates {

  @Override
  public void send(String topic, Object payload) {
    // Deliberately nothing.
  }
}
