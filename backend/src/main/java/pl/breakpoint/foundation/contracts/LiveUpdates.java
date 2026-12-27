package pl.breakpoint.foundation.contracts;

/**
 * Sends to everybody listening on a topic, after the surrounding transaction commits. Implemented
 * by orders (D); does nothing until then.
 */
public interface LiveUpdates {

  void send(String topic, Object payload);
}
