package pl.breakpoint.foundation.events;

import java.lang.reflect.Method;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.aop.interceptor.AsyncUncaughtExceptionHandler;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.task.AsyncTaskExecutor;
import org.springframework.scheduling.annotation.AsyncConfigurer;
import pl.breakpoint.foundation.web.SafeStackTrace;

/** A failing receiver is logged without the event and without exception messages (spec §08). */
@Configuration(proxyBeanMethods = false)
class AsyncFailures implements AsyncConfigurer {

  private static final Logger LOG = LoggerFactory.getLogger(AsyncFailures.class);

  private final AsyncTaskExecutor executor;

  // Named: with scheduling on there is more than one executor to choose from.
  AsyncFailures(@Qualifier("applicationTaskExecutor") AsyncTaskExecutor executor) {
    this.executor = executor;
  }

  @Override
  public AsyncTaskExecutor getAsyncExecutor() {
    return executor;
  }

  @Override
  public AsyncUncaughtExceptionHandler getAsyncUncaughtExceptionHandler() {
    return AsyncFailures::log;
  }

  // Not the arguments: they are the event.
  private static void log(Throwable ex, Method method, Object... arguments) {
    LOG.error(
        "Background work failed in {}.{}{}",
        method.getDeclaringClass().getName(),
        method.getName(),
        SafeStackTrace.of(ex));
  }
}
