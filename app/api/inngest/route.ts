import { serve } from "inngest/next";
import { office as client } from "../../../server/client";
import { functions } from "../../../server/functions";
export const { GET, POST, PUT } = serve({ client, functions });
