export type Status = {
  asleep: boolean;
  poisoned: boolean;
  burned: boolean;
  frozen: boolean;
  paralyzed: boolean;
  [key: string]: boolean;
};
