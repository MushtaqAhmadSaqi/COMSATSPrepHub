import React from 'react';
import AppIcon from './AppIcon';
import './StateDisplay.css';

/**
 * EmptyState — friendly placeholder when a list/page has no data.
 *
 * @param {object}   props
 * @param {string}   [props.icon='inbox'] — AppIcon key
 * @param {string}   props.title          — Primary message
 * @param {string}   [props.description]  — Secondary text
 * @param {string}   [props.actionLabel]  — CTA button text
 * @param {function} [props.onAction]     — CTA click handler
 */
export default function EmptyState({ icon = 'inbox', heading: Heading = 'p', title, description, actionLabel, onAction }) {
  return (
    <div className="empty-state ui-state-empty">
      <div className="ui-state-icon">
        <AppIcon name={icon} size={46} />
      </div>
      <Heading className="ui-state-title">{title}</Heading>
      {description && (
        <p className={`ui-state-desc${actionLabel ? ' ui-state-desc--spaced' : ''}`}>
          {description}
        </p>
      )}
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="ui-state-action"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
