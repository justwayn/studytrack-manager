import "server-only";
import { readServerConfig } from "./env";

export const settings = readServerConfig(process.env);
