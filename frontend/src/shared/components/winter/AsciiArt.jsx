/**
 * Hücre ızgarasını <pre> içinde basıyor. Ardışık aynı tonlu hücreler tek
 * span; parlayan hücreler (yıldız, süs, pencere, duman) tek tek span alıyor
 * ve sıra numarasını `--i` ile CSS'e veriyor, gecikme ondan hesaplanıyor.
 * Tamamen dekoratif: ekran okuyucudan gizli, tıklamaları geçiriyor.
 */
import React from 'react';
import PropTypes from 'prop-types';

export default function AsciiArt({ runs, className = '', testId = undefined, style = undefined }) {
  return (
    <pre className={`wt-art ${className}`} aria-hidden="true" data-testid={testId} style={style}>
      {runs.map((row, r) => (
        <React.Fragment key={r}>
          {row.map((run, i) =>
            run.tone ? (
              <span
                key={i}
                className={`wt-art__${run.tone}`}
                style={run.index != null ? { '--i': run.index } : undefined}
              >
                {run.text}
              </span>
            ) : (
              run.text
            )
          )}
          {r < runs.length - 1 ? '\n' : null}
        </React.Fragment>
      ))}
    </pre>
  );
}

AsciiArt.propTypes = {
  runs: PropTypes.arrayOf(
    PropTypes.arrayOf(
      PropTypes.shape({
        text: PropTypes.string.isRequired,
        tone: PropTypes.string,
        index: PropTypes.number,
      })
    )
  ).isRequired,
  className: PropTypes.string,
  testId: PropTypes.string,
  style: PropTypes.objectOf(PropTypes.oneOfType([PropTypes.string, PropTypes.number])),
};

