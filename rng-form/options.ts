/** What a form gives its fields to choose from. Apart from the fields, so a page does not bring those in. */
export type createSelectPropsProps<Option> = {
  getOptionLabel: (option: Option) => string;
  optionModifier?: (option: Option) => unknown;
  groupBy?: (option: Option) => string;
  isOptionEqualToValue: (option: Option, value: Option) => boolean;
};

export function createSelectProps<Option>(
  options: Option[],
  props: createSelectPropsProps<Option>
) {
  return { options, ...props };
}

export type createToggleButtonsPropsProps<Option> = {
  getOptionLabel: (option: Option) => string;
  optionModifier?: (option: Option) => unknown;
};

export function createToggleButtonsProps<Option>(
  options: Option[],
  props: createToggleButtonsPropsProps<Option>
) {
  return { options, ...props };
}
