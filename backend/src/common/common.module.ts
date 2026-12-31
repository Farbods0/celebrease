import { ContactController } from "@/common/controllers/contact.controller";
import { NewsletterController } from "@/common/controllers/newsletter.controller";
import { EmailService } from "@/common/services/email.service";
import { PrismaService } from "@/common/services/prisma.service";
import { Global, Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { AuthModule } from "@thallesp/nestjs-better-auth";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";

@Global()
@Module({
    imports: [
        AuthModule.forRootAsync({
            inject: [ConfigService, PrismaService, EmailService],
            useFactory: (configService: ConfigService, prismaService: PrismaService, emailService: EmailService) => ({
                auth: betterAuth({
                    appName: "CeleBrease",
                    baseURL: configService.get<string>("betterAuth.url")!,
                    secret: configService.get<string>("betterAuth.secret")!,
                    database: prismaAdapter(prismaService, {
                        provider: "postgresql",
                    }),
                    emailVerification: {
                        sendOnSignUp: true,
                        sendVerificationEmail: (data) => {
                            console.log(`[AUTH] Verification link for ${data.user.email}: ${data.url}`);
                            void emailService
                                .verifyEmail({
                                    email: data.user.email,
                                    url: data.url,
                                })
                                .catch((err) => console.error("Failed to send verification email:", err));
                            return Promise.resolve();
                        },
                    },
                    emailAndPassword: {
                        enabled: true,
                        requireVerification: true,
                        sendResetPassword: (data) => {
                            console.log(`[AUTH] Password reset link for ${data.user.email}: ${data.url}`);
                            void emailService
                                .resetPassword({
                                    email: data.user.email,
                                    url: data.url,
                                })
                                .catch((err) => console.error("Failed to send reset email:", err));
                            return Promise.resolve();
                        },
                    },
                    user: {
                        additionalFields: {
                            role: {
                                type: "string",
                            },
                            banned: {
                                type: "boolean",
                                defaultValue: false,
                            },
                            phone: {
                                type: "string",
                                required: false,
                            },
                            region: {
                                type: "string",
                                required: false,
                            },
                        },
                    },
                    socialProviders: {
                        google: {
                            clientId: configService.get<string>("google.clientId") || process.env.GOOGLE_CLIENT_ID || "",
                            clientSecret: configService.get<string>("google.clientSecret") || process.env.GOOGLE_CLIENT_SECRET || "",
                        },
                    },
                    trustedOrigins: configService.get<string>("client")?.split(",") || [],
                    rateLimit: {
                        enabled: true,
                        window: 60,
                        max: 300,
                        customRules: {
                            "/get-session": false,
                            "/sign-in/*": { window: 60, max: 30 },
                            "/sign-up/*": { window: 60, max: 20 },
                            "/forget-password/*": { window: 60, max: 10 },
                            "/request-password-reset": { window: 60, max: 10 },
                            "/send-verification-email": { window: 60, max: 10 },
                        },
                    },
                    advanced: {
                        ipAddress: {
                            ipAddressHeaders: ["cf-connecting-ip", "x-real-ip", "x-forwarded-for"],
                            trustedProxies: [
                                "10.0.0.0/8",
                                "172.16.0.0/12",
                                "192.168.0.0/16",
                                "100.64.0.0/10",
                                "127.0.0.1/32",
                                "::1/128",
                                "fc00::/7",
                            ],
                        },
                        // Production (HTTPS): cross-site cookies require sameSite=none + secure.
                        // Development (HTTP localhost): secure=true cookies are silently dropped by
                        // the browser, so we must use sameSite=lax + secure=false.
                        defaultCookieAttributes:
                            configService.get<string>("nodeEnv") === "production"
                                ? { sameSite: "none" as const, secure: true }
                                : { sameSite: "lax" as const, secure: false },
                    },
                }),
            }),
        }),
    ],
    controllers: [ContactController, NewsletterController],
    providers: [PrismaService, EmailService],
    exports: [PrismaService, EmailService],
})
export class CommonModule {}
