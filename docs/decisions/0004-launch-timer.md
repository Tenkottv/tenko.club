# 4. Keep the launch time with the static catalogue

I matched Design 07’s launch window and used white ASCII on black. I chose a native [modal dialog](https://developer.mozilla.org/en-US/docs/Web/API/HTMLDialogElement/showModal) for keyboard dismissal and focus handling. I kept Start as a second entry because narrow screens hide the clock. Opening a direct link takes priority over the timer.

I use a single UTC timestamp in the page. An empty or [unparseable date](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Date/parse) leaves the original TBC artwork intact. I calculate time remaining from the device clock on each tick so suspended tabs catch up. I round up to avoid announcing launch early. I cancel updates on close. A wrong device clock can skew the display, so this never controls purchasing.

I ruled out a remote scheduling service because this is a static announcement and a release already goes through Pages. I ruled out an animated image because it cannot track the deadline. There is no extra request, storage or tracking. I check the accessible time label and the Pages deployment result. I can remove the date to return to TBC or revert the release through a pull request.
