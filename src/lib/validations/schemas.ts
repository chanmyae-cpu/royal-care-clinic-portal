import { z } from "zod";

const TIME_HHMM_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;
const YMD_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export const loginSchema = z.object({
  email: z.string().trim().email("validation.invalidEmail"),
  password: z.string().min(8, "validation.passwordMin"),
});

export const registerPatientSchema = z
  .object({
    fullName: z.string().trim().min(2, "validation.nameMin").max(120, "validation.nameMax"),
    email: z.string().trim().email("validation.invalidEmail"),
    phone: z
      .string()
      .trim()
      .min(6, "validation.phoneInvalid")
      .max(25, "validation.phoneInvalid"),
    password: z
      .string()
      .min(8, "validation.passwordMin")
      .max(72, "validation.passwordMax"),
    confirmPassword: z.string().min(8, "validation.passwordMin"),
    preferredLanguage: z.enum(["en", "my"]).default("en"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "validation.passwordMismatch",
  });

export const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2, "validation.nameMin").max(120, "validation.nameMax"),
  phone: z
    .string()
    .trim()
    .min(6, "validation.phoneInvalid")
    .max(25, "validation.phoneInvalid")
    .or(z.literal("")),
  preferredLanguage: z.enum(["en", "my"]),
  dateOfBirth: z
    .string()
    .regex(YMD_REGEX, "validation.dateInvalid")
    .or(z.literal(""))
    .optional(),
  emergencyContactName: z.string().trim().max(120).optional(),
  emergencyContactPhone: z.string().trim().max(25).optional(),
});

export const bookAppointmentSchema = z.object({
  doctorId: z.string().uuid("validation.doctorRequired"),
  startsAtIso: z.string().datetime({ offset: true, message: "validation.slotRequired" }),
  reason: z.string().trim().max(500, "validation.reasonMax").optional().default(""),
});

export const staffBookAppointmentSchema = bookAppointmentSchema.extend({
  patientId: z.string().uuid("validation.patientRequired"),
  bookingSource: z.enum(["staff", "walk_in"]).default("staff"),
});

export const walkInRegistrationSchema = z.object({
  fullName: z.string().trim().min(2, "validation.nameMin").max(120, "validation.nameMax"),
  email: z.string().trim().email("validation.invalidEmail"),
  phone: z.string().trim().min(6, "validation.phoneInvalid").max(25, "validation.phoneInvalid"),
  doctorId: z.string().uuid("validation.doctorRequired"),
  startsAtIso: z.string().datetime({ offset: true, message: "validation.slotRequired" }),
  reason: z.string().trim().max(500, "validation.reasonMax").optional().default(""),
});

export const cancelAppointmentSchema = z.object({
  appointmentId: z.string().uuid("validation.appointmentRequired"),
  cancellationReason: z
    .string()
    .trim()
    .min(3, "validation.cancelReasonMin")
    .max(500, "validation.reasonMax"),
});

export const rescheduleAppointmentSchema = z.object({
  appointmentId: z.string().uuid("validation.appointmentRequired"),
  newStartsAtIso: z.string().datetime({ offset: true, message: "validation.slotRequired" }),
  reason: z.string().trim().max(500, "validation.reasonMax").optional().default(""),
});

export const updateAppointmentStatusSchema = z.object({
  appointmentId: z.string().uuid("validation.appointmentRequired"),
  status: z.enum(["confirmed", "cancelled", "completed", "no_show"]),
  note: z.string().trim().max(500).optional().default(""),
});

export const doctorScheduleSchema = z
  .object({
    doctorId: z.string().uuid(),
    dayOfWeek: z.coerce.number().int().min(0).max(6),
    startTime: z.string().regex(TIME_HHMM_REGEX, "validation.timeInvalid"),
    endTime: z.string().regex(TIME_HHMM_REGEX, "validation.timeInvalid"),
    breakStart: z.string().regex(TIME_HHMM_REGEX, "validation.timeInvalid").or(z.literal("")),
    breakEnd: z.string().regex(TIME_HHMM_REGEX, "validation.timeInvalid").or(z.literal("")),
    isActive: z.boolean(),
  })
  .refine((d) => d.endTime > d.startTime, {
    path: ["endTime"],
    message: "validation.endAfterStart",
  })
  .refine(
    (d) =>
      (!d.breakStart && !d.breakEnd) ||
      (Boolean(d.breakStart) &&
        Boolean(d.breakEnd) &&
        d.breakEnd > d.breakStart &&
        d.breakStart >= d.startTime &&
        d.breakEnd <= d.endTime),
    {
      path: ["breakEnd"],
      message: "validation.invalidBreakWindow",
    }
  );

export const scheduleExceptionSchema = z
  .object({
    doctorId: z.string().uuid().nullable(),
    exceptionDate: z.string().regex(YMD_REGEX, "validation.dateInvalid"),
    startTime: z.string().regex(TIME_HHMM_REGEX, "validation.timeInvalid").or(z.literal("")),
    endTime: z.string().regex(TIME_HHMM_REGEX, "validation.timeInvalid").or(z.literal("")),
    exceptionType: z.enum(["holiday", "time_off", "clinic_closure", "custom_hours"]),
    reason: z.string().trim().min(2, "validation.reasonRequired").max(300),
  })
  .refine(
    (d) =>
      (!d.startTime && !d.endTime) ||
      (Boolean(d.startTime) && Boolean(d.endTime) && d.endTime > d.startTime),
    {
      path: ["endTime"],
      message: "validation.endAfterStart",
    }
  );

export const doctorProfileUpdateSchema = z.object({
  fullName: z.string().trim().min(2, "validation.nameMin").max(120),
  phone: z.string().trim().max(25).optional().default(""),
  qualificationEn: z.string().trim().min(2, "validation.required").max(200),
  qualificationMy: z.string().trim().min(2, "validation.required").max(200),
  bioEn: z.string().trim().min(10, "validation.required").max(1000),
  bioMy: z.string().trim().min(10, "validation.required").max(1000),
  consultationInfoEn: z.string().trim().max(500).default(""),
  consultationInfoMy: z.string().trim().max(500).default(""),
  isAvailable: z.boolean().default(true),
});

export const adminDoctorUpdateSchema = z.object({
  doctorId: z.string().uuid("validation.doctorRequired"),
  profileId: z.string().uuid(),
  fullName: z.string().trim().min(2, "validation.nameMin").max(120, "validation.nameMax"),
  specialtyId: z.string().uuid("validation.required"),
  qualificationEn: z.string().trim().min(2, "validation.required").max(200),
  qualificationMy: z.string().trim().min(2, "validation.required").max(200),
  bioEn: z.string().trim().min(10, "validation.required").max(1000),
  bioMy: z.string().trim().min(10, "validation.required").max(1000),
  consultationInfoEn: z.string().trim().max(500).default(""),
  consultationInfoMy: z.string().trim().max(500).default(""),
  isAvailable: z.boolean().default(true),
});

export const specialtySchema = z.object({
  id: z.string().uuid().optional(),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9-]+$/, "validation.slugInvalid"),
  nameEn: z.string().trim().min(2, "validation.required").max(120),
  nameMy: z.string().trim().min(2, "validation.required").max(120),
  descriptionEn: z.string().trim().min(5, "validation.required").max(500),
  descriptionMy: z.string().trim().min(5, "validation.required").max(500),
  iconName: z.string().trim().min(2).max(40).default("stethoscope"),
  isActive: z.boolean().default(true),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
});

export const staffInviteSchema = z.object({
  fullName: z.string().trim().min(2, "validation.nameMin").max(120),
  email: z.string().trim().email("validation.invalidEmail"),
  invitedRole: z.enum(["doctor", "staff", "admin"]),
  specialtyId: z.string().uuid().optional().nullable(),
});

export const acceptInvitationSchema = z
  .object({
    token: z.string().trim().min(16, "validation.required"),
    password: z.string().min(8, "validation.passwordMin").max(72),
    confirmPassword: z.string().min(8, "validation.passwordMin"),
    phone: z.string().trim().min(6, "validation.phoneInvalid").max(25),
    preferredLanguage: z.enum(["en", "my"]).default("en"),
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ["confirmPassword"],
    message: "validation.passwordMismatch",
  });

export const openingHourEntrySchema = z
  .object({
    open: z.string().regex(TIME_HHMM_REGEX, "validation.timeInvalid").nullable(),
    close: z.string().regex(TIME_HHMM_REGEX, "validation.timeInvalid").nullable(),
    closed: z.boolean(),
  })
  .refine(
    (entry) =>
      entry.closed ||
      (entry.open !== null && entry.close !== null && entry.close > entry.open),
    {
      path: ["close"],
      message: "validation.endAfterStart",
    }
  );

export const clinicOpeningHoursSchema = z.object({
  monday: openingHourEntrySchema,
  tuesday: openingHourEntrySchema,
  wednesday: openingHourEntrySchema,
  thursday: openingHourEntrySchema,
  friday: openingHourEntrySchema,
  saturday: openingHourEntrySchema,
  sunday: openingHourEntrySchema,
});

export const clinicSettingsSchema = z.object({
  clinicNameEn: z.string().trim().min(2, "validation.required").max(120),
  clinicNameMy: z.string().trim().min(2, "validation.required").max(120),
  clinicTimezone: z.string().trim().min(3, "validation.required").max(80),
  appointmentDurationMinutes: z.coerce.number().int().min(10).max(120),
  cancellationDeadlineHours: z.coerce.number().int().min(0).max(168),
  bookingAdvanceDays: z.coerce.number().int().min(1).max(180),
  contactAddressEn: z.string().trim().max(300),
  contactAddressMy: z.string().trim().max(300),
  contactPhone: z.string().trim().max(40),
  contactEmail: z.string().trim().email("validation.invalidEmail").or(z.literal("")),
  notificationsEnabled: z.boolean(),
  clinicOpeningHours: clinicOpeningHoursSchema.optional(),
});
