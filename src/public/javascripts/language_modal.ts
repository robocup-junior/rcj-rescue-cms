function changeLanguage(langKey: string) {
    try {
        const injector = angular.element(document.body).injector();
        const $translate = injector.get<angular.translate.ITranslateService>('$translate');
        $translate.use(langKey).then(function() {
            window.location.reload();
        });
    } catch (e) {
        // Fallback for non-angular pages or if injection fails
        console.error("Language switch failed, reloading anyway...", e);
        window.location.reload();
    }
}

export {};
