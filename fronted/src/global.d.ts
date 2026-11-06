interface Window {
  XLSX?: {
    utils: {
      json_to_sheet: (rows: Record<string, string | number>[]) => {
        '!cols'?: Array<{ wch: number }>;
      };
      book_new: () => object;
      book_append_sheet: (
        workbook: object,
        worksheet: { '!cols'?: Array<{ wch: number }> },
        name: string,
      ) => void;
    };
    writeFile: (workbook: object, filename: string) => void;
  };
}
