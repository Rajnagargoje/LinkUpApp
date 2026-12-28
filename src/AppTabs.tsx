import { lazy, Suspense, useEffect } from "react";
import { Redirect, Route } from "react-router-dom";
import {
  IonIcon,
  IonBadge,
  IonLabel,
  IonRouterOutlet,
  IonTabBar,
  IonTabButton,
  IonTabs,
} from "@ionic/react";
import {
  home,
  mailOutline,
  peopleOutline,
  personCircleOutline,
} from "ionicons/icons";

import HomePage from "./pages/homePage/HomePage";

import "./Apptabs.scss";
import { useRealtimeConnection } from "./hooks/useRealtimeConnection";
// Tab + secondary screens are split into their own chunks and prefetched
// while idle, so opening the app downloads only the Rooms home first.
const ChatPage = lazy(() => import("./pages/roomchat/RoomChatPage"));
const OneTwoOneChat = lazy(() => import("./pages/randomchat/OneTwoOneChat"));
const SettingsPage = lazy(() => import("./pages/profile/SettingsPage"));
const ProfilePage = lazy(() => import("./pages/profile/Me"));
const PeoplePage = lazy(() => import("./pages/people/PeoplePage"));
const FriendsPage = lazy(() => import("./pages/friends/FriendsPage"));
const PersonDetailPage = lazy(() => import("./pages/people/PersonDetailsPage"));
const FriendChatPage = lazy(() => import("./pages/friends/FriendChatPage"));

// NOTE: this component renders *inside* the single top-level
// <IonReactRouter> from App.tsx. It previously mounted its own nested
// <IonApp>/<IonReactRouter>, which meant the app briefly had two
// routers fighting over history — removed as part of the routing
// cleanup.
import { useNotifications } from "./contexts/NotificationContext";
import { badgeCount } from "./service/notificationService";
const NotificationsPage = lazy(() => import("./pages/notifications/NotificationsPage"));
const NotificationSettingsPage = lazy(() => import("./pages/notifications/NotificationSettingsPage"));

const AppTabs: React.FC = () => {
  const { counts } = useNotifications();
  // Opens the shared, authenticated real-time socket for as long as the
  // authenticated app shell is mounted, and cleanly tears it down on
  // logout / unmount.
  useRealtimeConnection();

  useEffect(() => {
    const idle = (window as any).requestIdleCallback as
      ((cb: () => void) => number) | undefined;
    const prefetch = () => {
      void import("./pages/people/PeoplePage");
      void import("./pages/friends/FriendsPage");
      void import("./pages/profile/Me");
    };
    if (idle) idle(prefetch); else setTimeout(prefetch, 1500);
  }, []);

  return (
    <Suspense fallback={null}>
      {/* Pages with tabs */}
      <IonTabs>
        <IonRouterOutlet>
          <Route exact path="/app/home">
            <HomePage />
          </Route>

          <Route exact path="/app/people">
            <PeoplePage />
          </Route>

          <Route exact path="/app/friends">
            <FriendsPage />
          </Route>

          <Route exact path="/app/account">
            <ProfilePage />
          </Route>

          <Route exact path="/app">
            <Redirect to="/app/home" />
          </Route>
        </IonRouterOutlet>

        <IonTabBar slot="bottom" className="main-tab-bar">
          <IonTabButton tab="home" href="/app/home" className="main-tab-button">
            <IonIcon icon={home} />
            <IonLabel>Rooms</IonLabel>
          </IonTabButton>

          <IonTabButton
            tab="search"
            href="/app/friends"
            className="main-tab-button"
          >
            <IonIcon icon={mailOutline} />
            <IonLabel>Messages</IonLabel>
            {counts.messages + counts.requests > 0 && <IonBadge color="danger">{badgeCount(counts.messages + counts.requests)}</IonBadge>}
          </IonTabButton>

          <IonTabButton
            tab="series"
            href="/app/people"
            className="main-tab-button"
          >
            <IonIcon icon={peopleOutline} />
            <IonLabel>People</IonLabel>
          </IonTabButton>

          <IonTabButton
            tab="account"
            href="/app/account"
            className="main-tab-button"
          >
            <IonIcon icon={personCircleOutline} />
            <IonLabel>Me</IonLabel>
          </IonTabButton>
        </IonTabBar>
      </IonTabs>

      <Route exact path="/app/notifications"><NotificationsPage /></Route>
      <Route exact path="/app/notifications/settings"><NotificationSettingsPage /></Route>
      {/* Chat page */}
      <Route exact path="/app/chatPage">
        <ChatPage />
      </Route>

      {/* Friend-to-friend direct chat */}
      <Route exact path="/app/friend-chat/:conversationId">
        <FriendChatPage />
      </Route>

      {/*ONE TWO ONE Chat page */}
      <Route exact path="/app/randomchat">
        <OneTwoOneChat />
      </Route>
      {/* Settings page */}
      <Route path="/app/me/settings">
        <SettingsPage />
      </Route>
      {/* Person detail — opened from the People grid */}
      <Route exact path="/app/person/:personId">
        <PersonDetailPage />
      </Route>
    </Suspense>
  );
};

export default AppTabs;
