import { AppError } from "@/lib/errors";
import type { ServiceContext } from "./context";

export async function localTestLogin(ctx: ServiceContext, input: { account: "1234" | "5678"; password: string }) {
  if (!ctx.localTestAuth) throw new AppError("FORBIDDEN", "임시 로그인은 이 서버에서 사용할 수 없습니다.");
  return ctx.localTestAuth.signIn(input.account, input.password);
}
