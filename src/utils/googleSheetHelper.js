import Papa from 'papaparse';

export const loadGoogleSheet = async () => {

  try {

    const response = await fetch(
      'https://docs.google.com/spreadsheets/d/1L72v_npN25aMDUoiM1f94pWofgSu8OZdxHSGIJWxw3Q/export?format=csv&gid=2036726103'
    );

    const csvText = await response.text();

    const parsed = Papa.parse(csvText, {
      header: true,
      skipEmptyLines: true,
    });

    return {
      success: true,
      data: parsed.data,
    };

  } catch (error) {

    return {
      success: false,
      error: error.message,
    };

  }
};