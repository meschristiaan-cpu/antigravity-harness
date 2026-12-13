<?php

test('home page renders in a real browser', function () {
    visit('/')->assertNoJavaScriptErrors();
});
