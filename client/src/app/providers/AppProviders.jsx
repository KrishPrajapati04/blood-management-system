import { useState } from "react";
import { QueryClientProvider } from "@tanstack/react-query";

import { createAppQueryClient } from "../queryClient.js";

function AppProviders({ children, queryClient: injectedQueryClient }) {
  const [createdQueryClient] = useState(createAppQueryClient);
  const queryClient = injectedQueryClient ?? createdQueryClient;

  return (
    <QueryClientProvider client={queryClient}>
      {children}
    </QueryClientProvider>
  );
}

export default AppProviders;
