// app/index.tsx - Punto de entrada, redirige al login
import { Redirect } from "expo-router";

export default function Index() {
  return <Redirect href="/auth/login" />;
}
