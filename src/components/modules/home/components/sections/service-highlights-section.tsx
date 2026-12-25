import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  serviceHighlights,
  type ServiceHighlight,
} from "@/constants/service-highlights.constant";
import { usePublicStats } from "@/hooks/use-public-stats";
import { useScrollAnimation } from "@/hooks/use-scroll-animation";
import { animationClasses } from "@/lib/animations";
import { cn } from "@/lib/utils";
import { formatMetric } from "@/utils/number-format-utils";
import React, { useEffect, useRef, useState } from "react";

interface ServiceHighlightsProps {
  className?: string;
}

interface AnimatedCounterProps {
  value: string;
  duration?: number;
}

const AnimatedCounter: React.FC<AnimatedCounterProps> = ({
  value,
  duration = 2000,
}) => {
  const [display_value, set_display_value] = useState("0");
  const [is_visible, set_is_visible] = useState(false);
  const element_ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !is_visible) {
          set_is_visible(true);
        }
      },
      { threshold: 0.1 },
    );

    if (element_ref.current) {
      observer.observe(element_ref.current);
    }

    return () => observer.disconnect();
  }, [is_visible]);

  const matched_digits = value.match(/\d+/)?.[0] ?? null;

  useEffect(() => {
    if (!is_visible || !matched_digits) return;

    const target_number = parseInt(matched_digits);
    const match_index = value.indexOf(matched_digits);
    const prefix = value.substring(0, match_index);
    const suffix = value.substring(match_index + matched_digits.length);

    let start_time: number;
    let raf_id: number;
    const animate = (currentTime: number) => {
      if (!start_time) start_time = currentTime;
      const progress = Math.min((currentTime - start_time) / duration, 1);

      // Easing function for smooth animation
      const ease_out_quart = 1 - Math.pow(1 - progress, 4);
      const current_number = Math.floor(target_number * ease_out_quart);

      set_display_value(`${prefix}${current_number}${suffix}`);

      if (progress < 1) {
        raf_id = requestAnimationFrame(animate);
      }
    };

    raf_id = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(raf_id);
  }, [is_visible, value, duration, matched_digits]);

  return (
    <span ref={element_ref}>
      {!matched_digits ? (is_visible ? value : "0") : display_value}
    </span>
  );
};

interface HighlightCardProps {
  highlight: ServiceHighlight;
  index: number;
}

const HighlightCard: React.FC<HighlightCardProps> = ({ highlight, index }) => {
  const { icon: Icon, title, description, metric, color } = highlight;

  // Animation hook for each card
  const { ref: cardRef, is_visible: isCardVisible } =
    useScrollAnimation<HTMLDivElement>({
      animationType: "slideUp",
      duration: 600,
      threshold: 0.2,
      staggerDelay: index * 150,
    });

  return (
    <Card
      ref={cardRef}
      className={cn(
        "h-full group relative overflow-hidden transition-all duration-300 ease-out",
        "hover:scale-105 hover:shadow-2xl hover:-translate-y-2",
        "bg-card/50 backdrop-blur-sm border-border/50",
        "transform-gpu",
        animationClasses.hoverLift,
        isCardVisible
          ? "opacity-100 translate-y-0"
          : "opacity-0 translate-y-8",
      )}
    >
      {/* Background gradient overlay */}
      <div
        className={cn(
          "absolute inset-0 opacity-0 group-hover:opacity-10 transition-opacity duration-300",
          `bg-gradient-to-br from-${color} to-${color}/50`,
        )}
      />

      {/* Grid pattern overlay */}
      <div className="absolute inset-0 bg-grid-white/[0.02] bg-[size:20px_20px] opacity-50" />

      <CardHeader className="relative pb-2 sm:pb-3">
        <div className="flex items-center justify-between">
          <div
            className={cn(
              "p-2 sm:p-3 rounded-lg sm:rounded-xl transition-all duration-300",
              `bg-${color}/10 group-hover:bg-${color}/20`,
              "group-hover:scale-110 transform-gpu",
            )}
            aria-hidden="true"
          >
            <Icon
              className={cn(
                "h-6 w-6 sm:h-8 sm:w-8 transition-colors duration-300",
                `text-${color} group-hover:text-${color}`,
              )}
            />
          </div>
          <div
            className={cn(
              "text-right",
              "group-hover:scale-110 transition-transform duration-300 transform-gpu",
            )}
          >
            <div
              className={cn(
                "text-xl sm:text-2xl md:text-3xl font-bold transition-colors duration-300",
                `text-${color}`,
              )}
            >
              <AnimatedCounter value={metric} />
            </div>
          </div>
        </div>
      </CardHeader>

      <CardContent className="relative p-4 sm:p-6 pt-0">
        <CardTitle className="text-lg sm:text-xl md:text-2xl mb-2 sm:mb-3 group-hover:text-primary transition-colors duration-300">
          {title}
        </CardTitle>
        <p className="text-sm sm:text-base text-muted-foreground leading-relaxed group-hover:text-foreground/80 transition-colors duration-300">
          {description}
        </p>
      </CardContent>
    </Card>
  );
};

const HighlightCardSkeleton: React.FC = () => {
  return (
    <Card className="h-full relative overflow-hidden bg-card/50 backdrop-blur-sm border-border/50">
      <CardHeader className="pb-2 sm:pb-3">
        <div className="flex items-center justify-between">
          <Skeleton className="h-10 w-10 sm:h-12 sm:w-12 rounded-xl" />
          <Skeleton className="h-8 w-16 sm:h-10 sm:w-20" />
        </div>
      </CardHeader>
      <CardContent className="p-4 sm:p-6 pt-0">
        <Skeleton className="h-6 w-3/4 mb-3 sm:mb-4" />
        <div className="space-y-2">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" />
        </div>
      </CardContent>
    </Card>
  );
};

const SkeletonCTAStats: React.FC = () => {
  return (
    <div
      className="flex flex-wrap justify-center gap-4 sm:gap-6 md:gap-8"
      role="list"
      aria-label="Loading platform statistics"
    >
      {Array.from({ length: 4 }).map((_, index) => (
        <div key={`skeleton-stat-${index}`} className="flex items-center gap-1.5 sm:gap-2" role="listitem">
          <Skeleton className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full" aria-hidden="true" />
          <Skeleton className="h-4 w-20 sm:w-24 md:w-32" />
        </div>
      ))}
    </div>
  );
};

export const ServiceHighlightsSection: React.FC<ServiceHighlightsProps> = ({
  className,
}) => {
  // Fetch public stats for dynamic metrics
  const { stats, loading } = usePublicStats();

  // Create dynamic service highlights with real user count
  const dynamicServiceHighlights: ServiceHighlight[] = serviceHighlights.map(
    (highlight) => {
      if (highlight.title === "Trusted Community" && stats) {
        return {
          ...highlight,
          metric: formatMetric(stats.users),
          description: highlight.description.replace(
            "over 2 million satisfied riders",
            `over ${formatMetric(stats.users).replace('+', '')} satisfied riders`
          ),
        };
      }
      return highlight;
    }
  );

  // Create dynamic CTA statistics
  const dynamicStats = stats ? [
    { value: stats.rider[0].value, label: "Happy Riders", color: "bg-chart-1" },
    { value: stats.driver[1].value, label: "Active Drivers", color: "bg-chart-2" },
    { value: formatMetric(stats.cities) + "+", label: "Cities", color: "bg-chart-3" },
    { value: stats.rider[1].value, label: "Rating", color: "bg-chart-4" },
  ] : [
    { value: "10K+", label: "Happy Riders", color: "bg-chart-1" },
    { value: "2K+", label: "Active Drivers", color: "bg-chart-2" },
    { value: "50+", label: "Cities", color: "bg-chart-3" },
    { value: "4.9★", label: "Rating", color: "bg-chart-4" },
  ];

  // Animation refs are handled by useScrollAnimation

  // Animation hooks for section elements
  const { ref: headerRef, is_visible: isHeaderVisible } =
    useScrollAnimation<HTMLDivElement>({
      animationType: "fade",
      duration: 800,
      threshold: 0.1,
    });

  const { ref: ctaRef, is_visible: isCtaVisible } =
    useScrollAnimation<HTMLDivElement>({
      animationType: "slideUp",
      duration: 600,
      threshold: 0.3,
    });

  return (
    <section
      className={cn("relative overflow-hidden", className)}
      aria-labelledby="service-highlights-heading"
      role="region"
    >
      {/* Background gradient */}
      <div className="absolute inset-0 bg-gradient-to-b from-background via-muted/20 to-background" />

      {/* Decorative elements */}
      <div className="absolute top-1/4 left-1/4 w-64 h-64 bg-primary/5 rounded-full blur-3xl" />
      <div className="absolute bottom-1/4 right-1/4 w-64 h-64 bg-chart-1/5 rounded-full blur-3xl" />

      <div className="container relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section header - Enhanced Mobile */}
        <div
          ref={headerRef}
          className={cn(
            "text-center mb-8 sm:mb-12 md:mb-16 px-4 sm:px-0 transition-all duration-800",
            isHeaderVisible
              ? "opacity-100 translate-y-0"
              : "opacity-0 translate-y-6",
          )}
        >
          <div className="inline-flex items-center px-3 sm:px-4 py-1.5 sm:py-2 rounded-full bg-primary/10 border border-primary/20 mb-4 sm:mb-6">
            <span className="text-xs sm:text-sm font-medium text-primary">
              Platform Benefits
            </span>
          </div>
          <h2
            id="service-highlights-heading"
            className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-bold mb-4 sm:mb-6"
          >
            Why Choose{" "}
            <span className="bg-gradient-to-r from-primary via-chart-1 to-chart-2 bg-clip-text text-transparent">
              Go Journy
            </span>
          </h2>
          <p className="text-base sm:text-lg md:text-xl text-muted-foreground max-w-3xl mx-auto leading-relaxed">
            Experience the future of transportation with our cutting-edge
            platform designed for speed, safety, and convenience.
          </p>
        </div>

        {/* Service highlights grid - Enhanced Mobile */}
        <div
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 md:gap-8 lg:gap-12 px-4 sm:px-0"
          role="list"
          aria-label="Platform benefits and service highlights"
        >
          {loading
            ? Array.from({ length: 4 }).map((_, index) => (
                <div className="h-full" key={`skeleton-${index}`} role="listitem">
                  <HighlightCardSkeleton />
                </div>
              ))
            : dynamicServiceHighlights.map((highlight, index) => (
                <div className="h-full" key={highlight.title} role="listitem">
                  <HighlightCard highlight={highlight} index={index} />
                </div>
              ))}
        </div>

        {/* Bottom CTA section - Enhanced Mobile */}
        <div
          ref={ctaRef}
          className={cn(
            "text-center mt-8 sm:mt-12 md:mt-16 px-4 sm:px-0 transition-all duration-600",
            isCtaVisible
              ? "opacity-100 translate-y-0"
              : "opacity-0 translate-y-4",
          )}
        >
          <p className="text-sm sm:text-base text-muted-foreground mb-4 sm:mb-6">
            Join thousands of satisfied users who trust Go Journy for their
            daily transportation needs
          </p>
          {loading ? (
            <SkeletonCTAStats />
          ) : (
            <div
              className="flex flex-wrap justify-center gap-4 sm:gap-6 md:gap-8 text-xs sm:text-sm text-muted-foreground"
              role="list"
              aria-label="Platform statistics"
            >
              {dynamicStats.map((stat) => (
                <div key={stat.label} className="flex items-center gap-1.5 sm:gap-2" role="listitem">
                  <div
                    className={`w-1.5 h-1.5 sm:w-2 sm:h-2 ${stat.color} rounded-full`}
                    aria-hidden="true"
                  />
                  <span>{stat.value} {stat.label}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
