import { useEffect, useMemo, useState } from 'react';

interface UseStaggeredAnimationOptions {
  itemCount: number;
  staggerDelay: number;
  enabled: boolean;
  animationDuration: number;
}

interface StaggeredAnimationState {
  visibleItems: Set<number>;
  isAnimating: boolean;
  currentIndex: number;
}

/**
 * Hook for managing staggered animations of list items
 * Provides progressive reveal of items with configurable delays
 */
export function useStaggeredAnimation({
  itemCount,
  staggerDelay,
  enabled,
  animationDuration,
}: UseStaggeredAnimationOptions) {
  const [state, setState] = useState<StaggeredAnimationState>({
    visibleItems: new Set(),
    isAnimating: false,
    currentIndex: 0,
  });

  // Start staggered animation when enabled
  useEffect(() => {
    if (!enabled || itemCount === 0) {
      return;
    }

    const timeouts: NodeJS.Timeout[] = [];

    const resetTimeout = setTimeout(() => {
      setState({
        visibleItems: new Set(),
        isAnimating: true,
        currentIndex: 0,
      });
    }, 0);
    timeouts.push(resetTimeout);

    for (let i = 0; i < itemCount; i++) {
      const timeout = setTimeout(() => {
        setState((prev) => ({
          ...prev,
          visibleItems: new Set([...prev.visibleItems, i]),
          currentIndex: i + 1,
          isAnimating: i < itemCount - 1,
        }));
      }, i * staggerDelay);

      timeouts.push(timeout);
    }

    // Cleanup timeouts
    return () => {
      timeouts.forEach((timeout) => clearTimeout(timeout));
    };
  }, [itemCount, staggerDelay, enabled]);

  const effectiveState = useMemo<StaggeredAnimationState>(() => {
    if (!enabled || itemCount === 0) {
      return {
        visibleItems: new Set(Array.from({ length: itemCount }, (_, i) => i)),
        isAnimating: false,
        currentIndex: itemCount,
      };
    }
    return state;
  }, [enabled, itemCount, state]);

  // Helper function to get animation styles for an item
  const getItemAnimationStyles = (index: number): React.CSSProperties => {
    if (!enabled) {
      return {};
    }

    const isVisible = effectiveState.visibleItems.has(index);
    const delay = index * staggerDelay;

    return {
      opacity: isVisible ? 1 : 0,
      transform: isVisible ? 'translateY(0)' : 'translateY(20px)',
      transition: `opacity ${animationDuration}ms ease-out ${delay}ms, transform ${animationDuration}ms ease-out ${delay}ms`,
    };
  };

  // Helper function to get animation class for an item
  const getItemAnimationClass = (index: number): string => {
    if (!enabled) {
      return '';
    }

    const isVisible = effectiveState.visibleItems.has(index);
    return isVisible ? 'animate-fade-in-stagger' : '';
  };

  return {
    visibleItems: effectiveState.visibleItems,
    isAnimating: effectiveState.isAnimating,
    currentIndex: effectiveState.currentIndex,
    getItemAnimationStyles,
    getItemAnimationClass,
    isItemVisible: (index: number) => effectiveState.visibleItems.has(index),
  };
}
