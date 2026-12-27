package pl.breakpoint.foundation.contracts;

import static pl.breakpoint.foundation.contracts.InvalidOptionsException.Problem.REPEAT_NOT_ALLOWED;
import static pl.breakpoint.foundation.contracts.InvalidOptionsException.Problem.TOO_FEW;
import static pl.breakpoint.foundation.contracts.InvalidOptionsException.Problem.TOO_MANY;
import static pl.breakpoint.foundation.contracts.InvalidOptionsException.Problem.UNKNOWN_OPTION;

import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

final class OptionRules {

  private OptionRules() {}

  static List<ArticleOption> choose(List<OptionGroup> groups, List<ChosenOption> chosen) {
    Map<Long, Long> counts = new HashMap<>();
    chosen.forEach(o -> counts.merge(o.optionId(), (long) o.count(), Long::sum));
    List<ArticleOption> result = new ArrayList<>();
    for (OptionGroup group : groups) {
      result.addAll(chooseOf(group, counts));
    }
    if (!counts.isEmpty()) {
      throw new InvalidOptionsException(UNKNOWN_OPTION);
    }
    return Collections.unmodifiableList(result);
  }

  // Takes the group's options out of counts, so that what stays belongs to no group.
  private static List<ArticleOption> chooseOf(OptionGroup group, Map<Long, Long> counts) {
    List<ArticleOption> result = new ArrayList<>();
    long total = 0;
    for (ArticleOption option : group.options()) {
      long count = counts.getOrDefault(option.id(), 0L);
      counts.remove(option.id());
      if (count > 1 && !group.rule().repeatsAllowed()) {
        throw new InvalidOptionsException(REPEAT_NOT_ALLOWED);
      }
      total += count;
      // Checked before the list is filled, so that a huge count cannot exhaust the memory.
      if (total > group.rule().max()) {
        throw new InvalidOptionsException(TOO_MANY);
      }
      result.addAll(Collections.nCopies((int) count, option));
    }
    if (total < group.rule().min()) {
      throw new InvalidOptionsException(TOO_FEW);
    }
    return result;
  }
}
