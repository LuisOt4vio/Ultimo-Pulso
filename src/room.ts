import { useSyncExternalStore } from "react";
import { invitedTo } from "./net/party";
import { Session } from "./net/session";

/** A sala deste computador: uma só, dividida entre as telas e o jogo. */
export const room = new Session();
/** A sala do convite que a pessoa abriu, se abriu um. */
export const invited = invitedTo(globalThis.location?.search ?? "");
export const useRoom = () => useSyncExternalStore(room.subscribe, room.view);
