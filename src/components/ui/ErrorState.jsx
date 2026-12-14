import React from 'react';
import AppIcon from './AppIcon';
import './StateDisplay.css';

/**
 * ErrorState — displayed when a fetch/operation fails. Includes retry button.
 *
 * @param {object}   props
 * @param {string}   [props.message]  — Error description text
 * @param {function} [props.onRetry]  — Called when user clicks Retry
 */
export default function ErrorState({ message = 'Something went wrong. Please try again.', onRetry }) {
  return (
    <div className="error-state ui-state-error">
      <div className="ui-state-icon ui-state-icon--danger">
        <AppIcon name="error_outline" size={46} />
      </div>
      <p className="ui-state-title ui-state-title--error">
        Something went wrong
      </p>
      <p role="alert" className="ui-state-desc ui-state-desc--spaced">
        {message}
      </p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="ui-state-retry"
        >
          <AppIcon name="refresh" size={18} />
          Try Again
        </button>
      )}
    </div>
  );
}
