import { InterestedDrivers } from "@/components/modules/ride/interested-drivers";
import { RequestRideForm } from "@/components/modules/ride/request-ride-form";
import { ReviewModal } from "@/components/modules/ride/review-modal";
import { RideDetails } from "@/components/modules/ride/ride-details";
import { Skeleton } from "@/components/ui/skeleton";
import { GradientBackground } from "@/components/ui/gradient-background";
import config from "@/config";
import { useGetRidesQuery } from "@/redux/features/ride/ride-api";
import type { IRide, IDriver } from "@/types";
import { Car, MapPin, Users } from "lucide-react";
import { useState } from "react";

interface RiderHeroContentProps {
  onRideRequested?: (ride: IRide) => void;
  onRideCancelled?: () => void;
  defaultFormValues?: {
    pickupLat?: string;
    pickupLng?: string;
    destinationLat?: string;
    destinationLng?: string;
    price?: string;
  };
}

export function RiderHeroContent({
  onRideRequested,
  onRideCancelled,
  defaultFormValues,
}: RiderHeroContentProps) {
  const [current_ride, set_current_ride] = useState<IRide | null>(null);
  const [synced_response, set_synced_response] = useState<unknown>(null);
  const [review_data, set_review_data] = useState<{
    ride: IRide;
    driver: IDriver;
  } | null>(null);
  const {
    data: ridesResponse,
    isLoading,
    error,
  } = useGetRidesQuery(undefined, {
    pollingInterval: config.rideRefetchInterval,
  });

  // Each new server response replaces the local current ride
  if (ridesResponse?.data && ridesResponse !== synced_response) {
    // Find the current user's active ride (not completed or cancelled)
    const activeRide = ridesResponse.data.find(
      (ride) => ride.status !== "completed" && ride.status !== "cancelled",
    );
    set_synced_response(ridesResponse);
    set_current_ride(activeRide || null);
  }

  const handleRideRequested = (ride: IRide) => {
    set_current_ride(ride);
    onRideRequested?.(ride);
  };

  const handleRideCancelled = () => {
    set_current_ride(null);
    onRideCancelled?.();
  };

  const handleRideCompleted = (ride: IRide, driver: IDriver) => {
    set_review_data({ ride, driver });
  };

  const handleReviewModalClose = () => {
    set_review_data(null);
  };

  // Keep the form mounted when polling refetches after an error
  if (isLoading && !error) {
    return (
      <div className="mt-12 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <GradientBackground className="rounded-2xl">
          <div className="bg-card/50 backdrop-blur-sm border border-border/30 rounded-2xl shadow-xl overflow-hidden">
            <div className="p-8">
              <div className="text-center mb-8">
                <Skeleton className="w-16 h-16 mx-auto mb-4 rounded-full" />
                <Skeleton className="h-8 w-48 mx-auto mb-2" />
                <Skeleton className="h-5 w-64 mx-auto" />
              </div>
              <div className="max-w-3xl mx-auto space-y-6">
                <Skeleton className="h-4 w-full" />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="bg-card border rounded-lg p-4 space-y-4">
                    <Skeleton className="h-6 w-40" />
                    <Skeleton className="h-10 w-full" />
                    <Skeleton className="h-10 w-full" />
                  </div>
                  <div className="bg-card border rounded-lg p-4 space-y-4">
                    <Skeleton className="h-6 w-40" />
                    <Skeleton className="h-10 w-full" />
                    <Skeleton className="h-10 w-full" />
                  </div>
                </div>
                <Skeleton className="h-6 w-32" />
                <div className="bg-card border rounded-lg p-4 space-y-4">
                  <Skeleton className="h-6 w-40" />
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-4 w-48" />
                </div>
                <Skeleton className="h-12 w-full rounded-lg" />
                <div className="bg-muted/50 rounded-lg p-4 border">
                  <div className="space-y-2">
                    <Skeleton className="h-4 w-24" />
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-3/4" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </GradientBackground>
      </div>
    );
  }

  if (error && (error as any)?.status !== 404) {
    return (
      <div className="mt-12 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <GradientBackground className="rounded-2xl">
          <div className="bg-card/50 backdrop-blur-sm border border-border/30 rounded-2xl p-8 shadow-xl">
            <div className="text-center py-8">
              <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-destructive/10 flex items-center justify-center">
                <Car className="w-8 h-8 text-destructive" />
              </div>
              <h3 className="text-lg font-semibold text-foreground mb-2">
                Unable to Load Rides
              </h3>
              <p className="text-muted-foreground">
                We're having trouble loading your rides. Please check your
                connection and try again.
              </p>
            </div>
          </div>
        </GradientBackground>
      </div>
    );
  }
  return (
    <div className="mt-12 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <GradientBackground className="rounded-2xl">
        <div className="bg-card/50 backdrop-blur-sm border border-border/30 rounded-2xl shadow-xl overflow-hidden">
          {!current_ride ? (
            <div className="p-8">
              {/* Header Section */}
              <div className="text-center mb-8">
                <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-primary/10 flex items-center justify-center">
                  <MapPin className="w-8 h-8 text-primary" />
                </div>
                <h2 className="text-3xl font-bold text-foreground mb-2">
                  Book Your Next Ride
                </h2>
                <p className="text-muted-foreground text-lg">
                  Get connected with nearby drivers in minutes
                </p>
              </div>

              {/* Form Section */}
              <div className="max-w-3xl mx-auto">
                <RequestRideForm
                  onRideRequested={handleRideRequested}
                  defaultValues={defaultFormValues}
                />
              </div>
            </div>
          ) : (
            <div className="space-y-0">
              {current_ride.status === "requested" ? (
                <>
                  {/* Header with gradient background */}
                  <div className="bg-gradient-to-r from-primary/20 via-chart-1/20 to-chart-2/20 p-8 border-b border-border/30">
                    <div className="text-center">
                      <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-chart-4/20 flex items-center justify-center">
                        <Users className="w-8 h-8 text-chart-4" />
                      </div>
                      <h2 className="text-3xl font-bold text-foreground mb-2">
                        Finding Your Driver
                      </h2>
                      <p className="text-muted-foreground text-lg">
                        Drivers are showing interest in your ride request
                      </p>
                    </div>
                  </div>

                  {/* Content Grid */}
                  <div className="p-4 sm:p-6 lg:p-8">
                    <div className="grid gap-6 xl:grid-cols-2">
                      <div className="space-y-4 min-w-0">
                        <div className="flex items-center gap-2 mb-4">
                          <div className="w-2 h-2 rounded-full bg-chart-2"></div>
                          <h3 className="text-lg font-semibold text-foreground">
                            Ride Details
                          </h3>
                        </div>
                        <RideDetails
                          ride={current_ride}
                          onRideCancelled={handleRideCancelled}
                          onRideCompleted={handleRideCompleted}
                          className="max-w-none"
                        />
                      </div>

                      <div className="space-y-4 min-w-0">
                        <div className="flex items-center gap-2 mb-4">
                          <div className="w-2 h-2 rounded-full bg-chart-1"></div>
                          <h3 className="text-lg font-semibold text-foreground">
                            Available Drivers
                          </h3>
                        </div>
                        <InterestedDrivers ride={current_ride} />
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  {/* Header for active ride */}
                  <div className="bg-gradient-to-r from-chart-1/20 via-primary/20 to-chart-2/20 p-8 border-b border-border/30">
                    <div className="text-center">
                      <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-chart-1/20 flex items-center justify-center">
                        <Car className="w-8 h-8 text-chart-1" />
                      </div>
                      <h2 className="text-3xl font-bold text-foreground mb-2">
                        Your Current Ride
                      </h2>
                      <p className="text-muted-foreground text-lg">
                        Track your journey in real-time
                      </p>
                    </div>
                  </div>

                  {/* Content */}
                  <div className="p-4 sm:p-6 lg:p-8">
                    <div className="max-w-5xl mx-auto">
                      <RideDetails
                        ride={current_ride}
                        onRideCancelled={handleRideCancelled}
                        onRideCompleted={handleRideCompleted}
                        className="max-w-none"
                      />
                    </div>
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        {/* Review Modal */}
        {review_data && (
          <ReviewModal
            isOpen={!!review_data}
            onClose={handleReviewModalClose}
            ride={review_data.ride}
            driver={review_data.driver}
          />
        )}
      </GradientBackground>
    </div>
  );
}
