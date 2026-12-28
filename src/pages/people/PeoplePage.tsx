import {
  IonCol,
  IonContent,
  IonGrid,
  IonIcon,
  IonPage,
  IonRefresher,
  IonRefresherContent,
  IonRow,
  IonInfiniteScroll,
  IonInfiniteScrollContent,
  IonSkeletonText,
  IonToast,
  useIonRouter,
  useIonViewWillEnter,
} from "@ionic/react";

import {
  checkmarkCircle,
  chatbubbleEllipsesOutline,
  locationOutline,
  refreshOutline,
  personCircleOutline,
} from "ionicons/icons";

import { useMemo, useRef, useState } from "react";
import { Geolocation, Position } from "@capacitor/geolocation";

import Header from "../../header/Header";
import "./PeoplePage.scss";

import { getNearbyPeople, updateLocation } from "../../service/userService";
import { useAuth } from "../../contexts/AuthContext";
import { Persons } from "../../common/person.model";
import { discoverPeople } from "../../service/peopleService";
import { cloudinaryThumb } from "../../utils/image";

type FilterType = "all" | "nearby" | "online" | "new";

const FILTERS = [
  { id: "all" as FilterType, label: "Everyone" },
  {
    id: "nearby" as FilterType,
    label: "Nearby",
  },
  {
    id: "online" as FilterType,
    label: "Online",
  },
  {
    id: "new" as FilterType,
    label: "New here",
  },
];

const PeoplePage: React.FC = () => {
  const { user } = useAuth();
  const [people, setPeople] = useState<Persons[]>([]);
  const router = useIonRouter();
  const [activeFilter, setActiveFilter] = useState<FilterType>("all");

  const [loading, setLoading] = useState(true);

  const [locationLoading, setLocationLoading] = useState(false);

  const [locationPermission, setLocationPermission] = useState<boolean>(false);

  const [toastMessage, setToastMessage] = useState("");
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const lastLocationSent = useRef<{ lat: number; lng: number; at: number } | null>(null);

  const getCurrentLocation = async (): Promise<Position> => {
    const permission = await Geolocation.checkPermissions();

    if (
      permission.location !== "granted" &&
      permission.coarseLocation !== "granted"
    ) {
      const requested = await Geolocation.requestPermissions();

      if (
        requested.location !== "granted" &&
        requested.coarseLocation !== "granted"
      ) {
        throw new Error("Location permission was denied.");
      }
    }

    return Geolocation.getCurrentPosition({
      enableHighAccuracy: true,
      timeout: 10000,
      maximumAge: 60000,
    });
  };

  /*
   * ----------------------------------------------------
   * UPDATE USER LOCATION
   * ----------------------------------------------------
   */

  // const updateUserLocation = async (latitude: number, longitude: number) => {
  //   try {
  //     const response = await fetch(`${API_BASE_URL}/users/location`, {
  //       method: "POST",

  //       headers: {
  //         "Content-Type": "application/json",
  //       },

  //       body: JSON.stringify({
  //         latitude,
  //         longitude,
  //       }),
  //     });

  //     if (!response.ok) {
  //       throw new Error("Unable to update your location.");
  //     }
  //   } catch (error) {
  //     console.error("Location update error:", error);

  //     throw error;
  //   }
  // };

  /*
   * ----------------------------------------------------
   * GET NEARBY PEOPLE
   * ----------------------------------------------------
   */

  const fetchNearbyPeople = async () => {
    try {
      if (!people.length) setLoading(true);

      /*
       * Get GPS location
       */

      setLocationLoading(true);

      const position = await getCurrentLocation();

      const latitude = position.coords.latitude;

      const longitude = position.coords.longitude;

      setLocationPermission(true);

      /*
       * Send location to backend
       */

      // Skip the write when we sent almost the same spot moments ago.
      const last = lastLocationSent.current;
      const moved = !last || Math.hypot(latitude - last.lat, longitude - last.lng) > 0.001;
      if (moved || Date.now() - (last?.at ?? 0) > 300_000) {
        await updateLocation(user!.username, latitude, longitude);
        lastLocationSent.current = { lat: latitude, lng: longitude, at: Date.now() };
      }

      setLocationLoading(false);

      /*
       * Get nearby users
       */

      const data = await getNearbyPeople(user!.username, 10, true);
      setPeople(data.data);
      setHasMore(false);
    } catch (error) {
      console.error("Nearby people error:", error);

      setLocationLoading(false);

      setToastMessage("Unable to access your location or load nearby people.");
    } finally {
      setLoading(false);
    }
  };

  /*
   * ----------------------------------------------------
   * INITIAL LOAD
   * ----------------------------------------------------
   */

  const fetchPeople = async (force = false) => {
    if (!people.length) setLoading(true);
    try {
      const data = await discoverPeople(0, force);
      setPeople(data); setPage(0); setHasMore(data.length >= 50);
    }
    catch { setToastMessage("Unable to load people. Please try again."); }
    finally { setLoading(false); }
  };
  const loadMorePeople = async (event: CustomEvent<void>) => {
    try {
      const next = page + 1;
      const data = await discoverPeople(next);
      setPeople(previous => [...previous, ...data.filter(person =>
        !previous.some(old => old.publicId === person.publicId))]);
      setPage(next); setHasMore(data.length >= 50);
    } catch { setHasMore(false); }
    finally { (event.target as HTMLIonInfiniteScrollElement).complete(); }
  };
  useIonViewWillEnter(() => {
    // Keep already-rendered cards on screen; the 30s service cache makes
    // tab re-entry instant and only refetches when data is stale.
    if (activeFilter === "nearby") {
      if (!people.length) setLoading(true);
      void getNearbyPeople(user!.username)
        .then(response => { setPeople(response.data); setHasMore(false); })
        .catch(() => setToastMessage("Unable to load nearby people. Please try again."))
        .finally(() => setLoading(false));
    } else void fetchPeople();
  }, [activeFilter, user?.username]);

  /*
   * ----------------------------------------------------
   * FILTER PEOPLE
   * ----------------------------------------------------
   */

  const filteredPeople = useMemo(() => {
    switch (activeFilter) {
      case "online":
        return people.filter((Persons) => Persons.online);

      case "new":
        return people.filter((Persons) => Persons.meta === "New here");

      case "all":
        /*
         * For now return all.
         *
         * Later backend can provide
         * popularity score.
         */

        return people;

      case "nearby":
      default:
        return [...people].sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity));
    }
  }, [people, activeFilter]);

  /*
   * ----------------------------------------------------
   * REFRESH
   * ----------------------------------------------------
   */

  const handleRefresh = async (event: CustomEvent) => {
    if (activeFilter === "nearby") await fetchNearbyPeople(); else await fetchPeople(true);

    event.detail.complete();
  };

  /*
   * ----------------------------------------------------
   * CHAT
   * ----------------------------------------------------
   */

  const handleChat = (Persons: Persons) => {
    router.push(`/app/person/${Persons.publicId}`);

    /*
     * Later:
     *
     * history.push("/app/chatPage", {
     *   receiverId: Persons.id,
     *   username: Persons.name
     * });
     */
  };

  /*
   * ----------------------------------------------------
   * PROFILE
   * ----------------------------------------------------
   */

  const handleProfileClick = (Persons: Persons) => {
    router.push(`/app/person/${Persons.publicId}`);
  };

  /*
   * ----------------------------------------------------
   * LOCATION BUTTON
   * ----------------------------------------------------
   */

  const handleEnableLocation = async () => {
    await fetchNearbyPeople();
  };

  return (
    <IonPage>
      <Header />

      <IonContent fullscreen className="people-content">
        {/* -----------------------------------------
            LOCATION STATUS
        ------------------------------------------ */}

        {!locationPermission && !loading && (
          <div className="location-message">
            <IonIcon icon={locationOutline} />

            <div>
              <strong>Enable location</strong>

              <span>Allow location to discover people near you.</span>
            </div>

            <button onClick={handleEnableLocation}>
              <IonIcon icon={refreshOutline} />
            </button>
          </div>
        )}

        {/* -----------------------------------------
            FILTER CHIPS
        ------------------------------------------ */}

        <div className="people-filter-row">
          {FILTERS.map((filter) => (
            <button
              key={filter.id}
              className={`filter-chip ${
                activeFilter === filter.id ? "filter-chip--active" : ""
              }`}
              onClick={() => { setActiveFilter(filter.id); if (filter.id === "nearby") void fetchNearbyPeople(); else if (activeFilter === "nearby") void fetchPeople(); }}
            >
              {filter.label}

              {filter.id === "online" && (
                <span className="filter-chip-count">
                  {people.filter((Persons) => Persons.online).length}
                </span>
              )}

              {filter.id === "new" && (
                <span className="filter-chip-count">
                  {
                    people.filter((Persons) => Persons.meta === "New here")
                      .length
                  }
                </span>
              )}
            </button>
          ))}
        </div>

        {/* -----------------------------------------
            LOADING
        ------------------------------------------ */}

        {loading && people.length === 0 && (
          <IonGrid className="people-grid" aria-busy="true" aria-label="Loading people">
            <IonRow>
              {Array.from({ length: 6 }).map((_, index) => (
                <IonCol size="6" key={index}>
                  <div className="people-card">
                    <IonSkeletonText animated style={{ width: "100%", height: 180, margin: 0 }} />
                    <div className="people-card-info">
                      <IonSkeletonText animated style={{ width: "70%" }} />
                      <IonSkeletonText animated style={{ width: "45%" }} />
                    </div>
                  </div>
                </IonCol>
              ))}
            </IonRow>
          </IonGrid>
        )}

        {/* -----------------------------------------
            LOCATION LOADING
        ------------------------------------------ */}

        {locationLoading && !loading && (
          <div className="location-loading">
            <IonIcon icon={locationOutline} />

            <span>Updating your location...</span>
          </div>
        )}

        {/* -----------------------------------------
            EMPTY STATE
        ------------------------------------------ */}

        {!loading && people.length === 0 && filteredPeople.length === 0 && (
          <div className="people-empty">
            <IonIcon icon={personCircleOutline} />

            <h2>No people found</h2>

            <p>Try increasing your search radius or check again later.</p>

            <button onClick={fetchNearbyPeople}>Try again</button>
          </div>
        )}

        {/* -----------------------------------------
            PROFILE GRID
        ------------------------------------------ */}

        {filteredPeople.length > 0 && (
          <IonGrid className="people-grid">
            <IonRow>
              {filteredPeople.map((Persons) => (
                <IonCol size="6" key={Persons.publicId}>
                  <div
                    className="people-card"
                    onClick={() => handleProfileClick(Persons)}
                  >
                    {/* PROFILE IMAGE */}

                    <div className="people-card-avatar">
                      {Persons.profilePhoto ? (
                        <img src={cloudinaryThumb(Persons.profilePhoto, 400, 500)} alt={Persons.name} loading="lazy" decoding="async" />
                      ) : (
                        <IonIcon icon={personCircleOutline} />
                      )}
                    </div>

                    {/* ONLINE */}

                    {Persons.online && (
                      <span
                        className="people-card-online-dot"
                        aria-hidden="true"
                      />
                    )}

                    {/* CHAT BUTTON */}

                    <button
                      className="people-card-wave"
                      aria-label={`Message ${Persons.name}`}
                      onClick={(event) => {
                        event.stopPropagation();

                        handleChat(Persons);
                      }}
                    >
                      <IonIcon icon={chatbubbleEllipsesOutline} />
                    </button>

                    {/* PROFILE INFO */}

                    <div className="people-card-info">
                      <div className="people-card-name-row">
                        <span className="people-card-name">
                          {Persons.name}, {Persons.age}
                        </span>

                        {Persons.verified && (
                          <IonIcon
                            icon={checkmarkCircle}
                            className="people-card-verified"
                          />
                        )}
                      </div>

                      <span className="people-card-meta">
                        {Persons.online
                          ? "Active now"
                          : Persons.meta || "Offline"}
                      </span>

                      <span className="people-card-distance">
                        {Persons.distanceKm != null ? `📍 ${Persons.distanceKm.toFixed(1)} km away` : "Discover & connect"}
                      </span>
                    </div>
                  </div>
                </IonCol>
              ))}
            </IonRow>
          </IonGrid>
        )}

        {/* -----------------------------------------
            SEE ALL
        ------------------------------------------ */}

        {filteredPeople.length > 0 && (
          <div className="people-cta-wrap">
            <button className="people-cta" onClick={fetchNearbyPeople}>
              <IonIcon icon={refreshOutline} />
              Refresh nearby people
            </button>
          </div>
        )}

        {/* -----------------------------------------
            PULL TO REFRESH
        ------------------------------------------ */}

        <IonInfiniteScroll disabled={!hasMore || activeFilter === "nearby"} onIonInfinite={loadMorePeople}>
          <IonInfiniteScrollContent loadingText="Loading more people…" />
        </IonInfiniteScroll>

        <IonRefresher slot="fixed" onIonRefresh={handleRefresh}>
          <IonRefresherContent />
        </IonRefresher>

        {/* -----------------------------------------
            TOAST
        ------------------------------------------ */}

        <IonToast
          isOpen={toastMessage.length > 0}
          message={toastMessage}
          duration={3000}
          onDidDismiss={() => setToastMessage("")}
        />
      </IonContent>
    </IonPage>
  );
};

export default PeoplePage;
