package pl.breakpoint.foundation.auth;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.stereotype.Component;

/** Access tokens say only who logged in; role and state are read from the database. */
@Component
class AccessTokens {

  static final Duration LIFETIME = Duration.ofMinutes(15);
  static final String ISSUER = "breakpoint";
  static final String SESSION_CLAIM = "sid";

  private final JwtEncoder encoder;
  private final Clock clock;

  AccessTokens(JwtEncoder encoder, Clock clock) {
    this.encoder = encoder;
    this.clock = clock;
  }

  String issue(long accountId, long sessionId) {
    Instant now = clock.instant();
    JwtClaimsSet claims =
        JwtClaimsSet.builder()
            .issuer(ISSUER)
            .subject(Long.toString(accountId))
            .claim(SESSION_CLAIM, Long.toString(sessionId))
            .issuedAt(now)
            .expiresAt(now.plus(LIFETIME))
            .build();
    JwsHeader header = JwsHeader.with(MacAlgorithm.HS256).build();
    return encoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();
  }
}
