/** Perfil del usuario: nombre y objetivos diarios que mueven la barra de progreso. */
export interface ProfileResponse {
  name: string;
  dailyCalorieGoal: number;
  proteinGoal: number;
  carbsGoal: number;
  fatGoal: number;
  timezone: string;
}
