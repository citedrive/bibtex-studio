import React from "react";
import { usePagination, getCurrentRange, canGoNext, canGoPrevious, goToNextPage, goToPreviousPage } from "../../../core/stores/paginationStore";
const Pagination: React.FC = () => {
  const { totalItems } = usePagination();
  const { start, end } = getCurrentRange();
  const canNext = canGoNext();
  const canPrevious = canGoPrevious();
  // Don't render if there are no items and we're not in a loading state
  // This prevents the pagination from disappearing during loading
  if (totalItems === 0) {
    return null;
  }

  return (
    <div 
      className="flex items-center gap-2"
      style={{ 
        fontSize: "14px",
        color: "var(--clr-text-muted)",
        fontFamily: "var(--font-sans)",
        height: "32px"
      }}
    >
      {/* Item count display */}
      <span style={{ whiteSpace: "nowrap" }}>
        {start}–{end} of {totalItems.toLocaleString()}
      </span>
      
      {/* Navigation arrows */}
      <div className="flex items-center gap-1">
        {/* Previous button */}
        <button
          onClick={goToPreviousPage}
          disabled={!canPrevious}
          className="flex items-center justify-center disabled:cursor-not-allowed"
          style={{
            width: "32px",
            height: "32px",
            borderRadius: "8px",
            backgroundColor: canPrevious ? "var(--clr-background-light)" : "transparent",
            border: canPrevious ? "1px solid var(--clr-border)" : "none",
            color: "var(--clr-text-base)",
            cursor: canPrevious ? "pointer" : "not-allowed",
          }}
          aria-label={"Previous page"}
        >
          <svg width="15" height="15" viewBox="0 0 15 15" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M6.85355 3.14645C7.04882 3.34171 7.04882 3.65829 6.85355 3.85355L3.70711 7H12.5C12.7761 7 13 7.22386 13 7.5C13 7.77614 12.7761 8 12.5 8H3.70711L6.85355 11.1464C7.04882 11.3417 7.04882 11.6583 6.85355 11.8536C6.65829 12.0488 6.34171 12.0488 6.14645 11.8536L2.14645 7.85355C1.95118 7.65829 1.95118 7.34171 2.14645 7.14645L6.14645 3.14645C6.34171 2.95118 6.65829 2.95118 6.85355 3.14645Z" fill="currentColor" fillRule="evenodd" clipRule="evenodd"></path>
          </svg>
        </button>
        
        {/* Next button */}
        <button
          onClick={goToNextPage}
          disabled={!canNext}
          className="flex items-center justify-center disabled:cursor-not-allowed"
          style={{
            width: "32px",
            height: "32px",
            borderRadius: "8px",
            backgroundColor: canNext ? "var(--clr-background-light)" : "transparent",
            border: canNext ? "1px solid var(--clr-border)" : "none",
            color: "var(--clr-text-base)",
            cursor: canNext ? "pointer" : "not-allowed",
          }}
          aria-label={"Next page"}
        >
          <svg width="15" height="15" viewBox="0 0 15 15" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M8.14645 3.14645C8.34171 2.95118 8.65829 2.95118 8.85355 3.14645L12.8536 7.14645C13.0488 7.34171 13.0488 7.65829 12.8536 7.85355L8.85355 11.8536C8.65829 12.0488 8.34171 12.0488 8.14645 11.8536C7.95118 11.6583 7.95118 11.3417 8.14645 11.1464L11.2929 8H2.5C2.22386 8 2 7.77614 2 7.5C2 7.22386 2.22386 7 2.5 7H11.2929L8.14645 3.85355C7.95118 3.65829 7.95118 3.34171 8.14645 3.14645Z" fill="currentColor" fillRule="evenodd" clipRule="evenodd"></path>
          </svg>
        </button>
      </div>
    </div>
  );
};

export default Pagination;
