import React from "react";
import { fireEvent, render, screen, act } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import OneTwoOneChat from "./OneTwoOneChat";
import socketService from "../../service/socketService";

vi.mock("../../contexts/AuthContext", () => ({ useAuth: () => ({ user: { username: "alice" } }) }));
vi.mock("../../service/socketService", () => ({ default: {
  isConnected: vi.fn(() => true), onConnectionChange: vi.fn(() => vi.fn()),
  subscribe: vi.fn(), unsubscribe: vi.fn(), publish: vi.fn(() => true),
} }));
vi.mock("@ionic/react", async () => {
  const React = await import("react");
  const box = ({ children }: any) => <div>{children}</div>;
  return {
    IonPage: box, IonHeader: box, IonFooter: box, IonToolbar: box, IonButtons: box, IonTitle: box,
    IonBackButton: () => null, IonIcon: () => null, IonSpinner: () => null, IonAlert: () => null,
    IonContent: React.forwardRef(({ children }: any, ref) => {
      React.useImperativeHandle(ref, () => ({ scrollToBottom: vi.fn() }));
      return <div>{children}</div>;
    }),
    IonButton: ({ children, onClick, disabled, "aria-label": label }: any) => <button onClick={onClick} disabled={disabled} aria-label={label}>{children}</button>,
    IonInput: ({ onIonInput, onKeyDown, value, disabled, "aria-label": label }: any) => <input aria-label={label} value={value} disabled={disabled} onKeyDown={onKeyDown} onChange={e => onIonInput({ detail: { value: e.target.value } })} />,
    IonToggle: ({ children, checked, onIonChange }: any) => <label>{children}<input type="checkbox" checked={checked} onChange={e => onIonChange({ detail: { checked: e.target.checked } })} /></label>,
  };
});

function event(payload: object) {
  const callback = vi.mocked(socketService.subscribe).mock.calls.at(-1)![2];
  act(() => callback(payload, {} as any));
}

beforeEach(() => { vi.clearAllMocks(); });
describe("random chat", () => {
  it("waits for matching and displays only server-confirmed messages", () => {
    render(<OneTwoOneChat />);
    expect(screen.getByLabelText("Message")).toBeDisabled();
    fireEvent.click(screen.getByText("New chat"));
    expect(socketService.publish).toHaveBeenCalledWith("/app/random/join", { language: "", interests: [], aiFallback: false });
    event({ type: "WAITING" });
    event({ type: "MATCHED", matchId: "match1", partner: "bob" });
    fireEvent.change(screen.getByLabelText("Message"), { target: { value: "Hello" } });
    fireEvent.click(screen.getByLabelText("Send message"));
    expect(socketService.publish).toHaveBeenCalledWith("/app/random/message", { matchId: "match1", content: "Hello" });
    expect(screen.queryByText("Hello")).toBeNull();
    event({ type: "MESSAGE", matchId: "match1", id: "m1", sender: "alice", content: "Hello", timeStamp: "2026-09-19T12:00:00Z" });
    expect(screen.getByText("Hello")).toBeInTheDocument();
    event({ type: "MESSAGE", matchId: "old", id: "m2", sender: "bob", content: "Stale", timeStamp: "2026-09-19T12:00:00Z" });
    expect(screen.queryByText("Stale")).toBeNull();
  });

  it("waits for leave acknowledgement before searching for the next person", () => {
    render(<OneTwoOneChat />);
    event({ type: "MATCHED", matchId: "match1", partner: "bob" });
    fireEvent.click(screen.getByText("Next person"));
    expect(socketService.publish).toHaveBeenLastCalledWith("/app/random/leave", {});
    event({ type: "ENDED", matchId: "match1", message: "Partner left" });
    expect(socketService.publish).toHaveBeenLastCalledWith("/app/random/leave", {});
    event({ type: "ENDED", message: "Chat ended." });
    expect(socketService.publish).toHaveBeenLastCalledWith("/app/random/join", { language: "", interests: [], aiFallback: false });
  });

  it("disables sending on disconnect and leaves on unmount", () => {
    const view = render(<OneTwoOneChat />);
    event({ type: "MATCHED", matchId: "match1", partner: "bob" });
    act(() => vi.mocked(socketService.onConnectionChange).mock.calls[0][0](false));
    expect(screen.getByLabelText("Message")).toBeDisabled();
    expect(screen.getByText(/Connection lost/)).toBeInTheDocument();
    view.unmount();
    expect(socketService.publish).toHaveBeenLastCalledWith("/app/random/leave", {});
    expect(socketService.unsubscribe).toHaveBeenCalledWith("random-chat");
  });

  it("sends aiFallback only after the user explicitly enables AI companion mode", () => {
    render(<OneTwoOneChat />);
    const toggle = screen.getByLabelText(/AI companion mode/);
    expect(toggle).not.toBeChecked();
    fireEvent.click(screen.getByText("New chat"));
    expect(socketService.publish).toHaveBeenLastCalledWith("/app/random/join", { language: "", interests: [], aiFallback: false });
    event({ type: "ENDED", message: "Chat ended." });
    // Preferences card remounts in the ended phase; re-query the toggle.
    const toggleAfterEnd = screen.getByLabelText(/AI companion mode/);
    fireEvent.click(toggleAfterEnd);
    expect(toggleAfterEnd).toBeChecked();
    fireEvent.click(screen.getByText("New chat"));
    expect(socketService.publish).toHaveBeenLastCalledWith("/app/random/join", { language: "", interests: [], aiFallback: true });
  });

  it("labels an AI match persistently as a fictional AI companion, never a registered member", () => {
    render(<OneTwoOneChat />);
    event({ type: "MATCHED", matchId: "ai1", partner: "Mira", partnerKind: "AI", personaProfile: "A fictional travel writer." });
    expect(screen.getAllByText(/AI companion — fictional character/).length).toBeGreaterThan(0);
    expect(screen.getByText(/Mira is not a real person/)).toBeInTheDocument();
    expect(screen.queryByText(/Registered member/)).toBeNull();
    expect(screen.queryByText("Keep in touch")).toBeNull();
    expect(screen.getByText("Report")).toBeInTheDocument();
  });

  it("labels guest and registered-member partners correctly", () => {
    render(<OneTwoOneChat />);
    event({ type: "MATCHED", matchId: "g1", partner: "visitor", partnerKind: "HUMAN", partnerGuest: true });
    expect(screen.getByText(/· Guest/)).toBeInTheDocument();
    expect(screen.queryByText(/Registered member/)).toBeNull();
    event({ type: "MATCH_UPDATED", matchId: "g1", partner: "visitor", partnerKind: "HUMAN", partnerGuest: false });
    expect(screen.getByText(/· Registered member/)).toBeInTheDocument();
  });
});
