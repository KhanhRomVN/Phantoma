/**
 * ------------------------------------------------------------------
 * Confirm Question
 * ------------------------------------------------------------------
 * Câu hỏi dạng xác nhận có/không trong khối question.
 *
 * Main features:
 * - ConfirmQuestion : Component câu hỏi xác nhận
 * ------------------------------------------------------------------
 */

// ─── Imports ─────────────────────────────────────────────────────────────────
import React from 'react';
import { Question } from '../../types/chat/message.types';

interface ConfirmQuestionProps {
  q: Question;
  selectedValue: boolean | undefined;
  customValue: string;
  disabled: boolean;
  isAllAnswered: boolean;
  isAnswered: boolean;
  textareaRefs: React.MutableRefObject<Record<string, HTMLTextAreaElement | null>>;
  onConfirm: (value: boolean) => void;
  onCustomValueChange: (value: string) => void;
}

/**
 * Render confirm question with Yes/No bars and "Other" custom input.
 * All state and handlers are passed via props from the parent.
 */
const ConfirmQuestion: React.FC<ConfirmQuestionProps> = ({
  q,
  selectedValue,
  customValue,
  disabled,
  isAllAnswered,
  textareaRefs,
  onConfirm,
  onCustomValueChange,
}) => {
  const isDisabled = disabled || isAllAnswered;
  const selected = selectedValue;
  const greenColor =
    "rgb(var(--success))";
  const redColor =
    "rgb(var(--error))";

  const renderOptionBar = (
    value: boolean,
    label: string,
    color: string,
    isSelected: boolean,
  ) => {
    const borderColor = isSelected
      ? color
      : "rgb(var(--text-secondary))";
    const bgColor = isSelected
      ? `color-mix(in srgb, ${color} 20%, transparent)`
      : "transparent";

    return (
      <div
        onClick={() => {
          if (!isDisabled) {
            onConfirm(value);
          }
        }}
        style={{
          display: "flex",
          alignItems: "center",
          padding: "8px 16px",
          borderLeft: `3px solid ${borderColor}`,
          backgroundColor: bgColor,
          borderRadius: "0",
          cursor: isDisabled ? "default" : "pointer",
          fontSize: "13px",
          fontWeight: isSelected ? 600 : 400,
          color: isSelected ? color : "rgb(var(--text-primary))",
          transition: "all 0.15s ease",
          opacity: 1,
          width: "100%",
        }}
        onMouseEnter={(e) => {
          if (!isDisabled && !isSelected) {
            e.currentTarget.style.borderLeftColor =
              "rgb(var(--text-secondary))";
            e.currentTarget.style.color = "rgb(var(--text-primary))";
            e.currentTarget.style.backgroundColor =
              "color-mix(in srgb, rgb(var(--text-secondary)) 10%, transparent)";
          }
        }}
        onMouseLeave={(e) => {
          if (!isDisabled && !isSelected) {
            e.currentTarget.style.borderLeftColor =
              "rgb(var(--text-secondary))";
            e.currentTarget.style.color = "rgb(var(--text-primary))";
            e.currentTarget.style.backgroundColor = "transparent";
          }
        }}
      >
        <span>{label}</span>
      </div>
    );
  };

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "4px",
        padding: "4px 0",
      }}
    >
      {/* "Yes" option bar */}
      {renderOptionBar(true, "Yes", greenColor, selected === true)}

      {/* "No" option bar */}
      {renderOptionBar(false, "No", redColor, selected === false)}

      {/* Input bar for custom answer (like single-choice "Other") */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          padding: "8px 16px",
          borderLeft: `3px solid ${customValue.trim() ? "rgb(var(--primary))" : "rgb(var(--text-secondary))"}`,
          backgroundColor: customValue.trim()
            ? "color-mix(in srgb, rgb(var(--primary)) 20%, transparent)"
            : "transparent",
          transition: "all 0.15s ease",
          cursor: "pointer",
        }}
        onMouseEnter={(e) => {
          if (!isDisabled && !customValue.trim()) {
            e.currentTarget.style.borderLeftColor =
              "rgb(var(--text-secondary))";
            e.currentTarget.style.backgroundColor =
              "color-mix(in srgb, rgb(var(--text-secondary)) 10%, transparent)";
          }
        }}
        onMouseLeave={(e) => {
          if (!isDisabled && !customValue.trim()) {
            e.currentTarget.style.borderLeftColor =
              "rgb(var(--text-secondary))";
            e.currentTarget.style.backgroundColor = "transparent";
          }
        }}
      >
        <textarea data-question-input
          ref={(el) => {
            textareaRefs.current[`confirm-other-${q.id}`] = el;
          }}
          value={customValue}
          onChange={(e) => {
            onCustomValueChange(e.target.value);
          }}
          onFocus={(e) => e.target.select()}
          placeholder="Other opinion..."
          disabled={isDisabled}
          rows={1}
          style={{
            flex: 1,
            padding: "0px",
            backgroundColor: "transparent",
            color: "rgb(var(--text-primary))",
            border: "none",
            outline: "none",
            fontSize: "13px",
            fontWeight: customValue.trim() ? 600 : 400,
            fontFamily: "inherit",
            minWidth: "0px",
            resize: "none",
            overflowY: "hidden",
            lineHeight: "1.5",
          }}
        />
      </div>
    </div>
  );
};

export default ConfirmQuestion;
