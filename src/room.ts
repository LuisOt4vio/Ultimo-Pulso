import { useSyncExternalStore } from "react";
import { Session } from "./net/session";

/** A sala deste computador: uma só, dividida entre as telas e o jogo. */
export const room = new Session();
export const useRoom = () => useSyncExternalStore(room.subscribe, room.view);
