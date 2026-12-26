declare const competitionId:string,teamId:string,token:string,leagueId:string,teamDocDeadline:number;
interface MyMail {mailId:string;subject:string;time:number}
interface MyActivity {deadline:string;i18n:LocalizedText[];languages:{language:string;enable:boolean}[];name?:string;myDescription?:string;editable:boolean;reEdit?:boolean;sent?:boolean}
interface MyScope extends angular.IScope {competitionId:string;docEditable:boolean;leagues:LeagueSummary[];leagueName:string;competition:CompetitionSummary & {documents:{deadline:number}};mails:MyMail[];reservations:MyActivity[];survey:MyActivity[];go(path:string):void;goResv(id:string):void;goSurv(id:string):void;getLeagueName(id:string):string;time(time:number):string;mailView(mail:MyMail):void;editableColour(colour:string,editable:boolean):{'background-color':string}}
var app = angular.module("MyPage", ['ngTouch','ngAnimate', 'pascalprecht.translate', 'ngCookies']);

app.controller("MyPageController", ['$scope', '$http', '$translate', function ($scope: MyScope, $http: angular.IHttpService, $translate: angular.translate.ITranslateService) {
    const Toast = Swal.mixin({
        toast: true,
        position: 'top-end',
        showConfirmButton: false,
        timer: 3000
    });

    const currentLang = $translate.proposedLanguage() || $translate.use();
    const availableLangs =  $translate.getAvailableLanguageKeys();
    
    $scope.competitionId = competitionId

    $scope.docEditable = false;

    $scope.go = function (path) {
        window.location.href = path
    }

    $scope.goResv = function (id) {
        window.open(`/mypage/${teamId}/${token}/reservation/${id}`, '_blank');
    }

    $scope.goSurv = function (id) {
        window.open(`/mypage/${teamId}/${token}/survey/${id}`, '_blank');
    }

    $scope.getLeagueName = function (id){
        return($scope.leagues.find(l => l.id === id)!.name)
    }
    
    $http.get<LeagueSummary[]>("/api/competitions/leagues").then(function (response) {
        $scope.leagueName = response.data.find(l => l.id === leagueId)!.name;
        $http.get<MyScope["competition"]>("/api/competitions/" + competitionId).then(function (response) {
            $scope.competition = response.data
            let useDeadline = $scope.competition.documents.deadline;
            if(teamDocDeadline){
                useDeadline = teamDocDeadline;
            }
            if(new Date() < new Date(useDeadline * 1000)){
                $scope.docEditable = true;
            }
        })
    })

    $http.get<MyMail[]>(`/api/mail/my/${teamId}/${token}`).then(function (response) {
        $scope.mails = response.data;
    })

    $http.post<MyActivity[]>(`/api/reservation/list/${competitionId}`,{
        team: teamId,
        token: token,
        league: leagueId
    }).then(function (response) {
        $scope.reservations = response.data;
        for(let resv of $scope.reservations){
            let name = resv.i18n.filter(i => i.language == currentLang && resv.languages.some( l => l.language == i.language && l.enable));
            if(name.length == 1){
                resv.name = name[0].name;
                resv.myDescription = name[0].myDescription;
            }else{
                let name = resv.i18n.filter(i => resv.languages.some( l => l.language == i.language && l.enable));
                if(name.length > 0){
                    resv.name = name[0].name;
                    resv.myDescription = name[0].myDescription;
                }
            }

            if(new Date(resv.deadline) < new Date()) resv.editable = false;
            else resv.editable = true;
        }
    })

    $http.get<MyActivity[]>(`/api/survey/list/${competitionId}/${leagueId}/${teamId}`, { params: { token } }).then(function (response) {
        $scope.survey = response.data;
        for(let suvr of $scope.survey){
            let name = suvr.i18n.filter(i => i.language == currentLang && suvr.languages.some( l => l.language == i.language && l.enable));
            if(name.length == 1){
                suvr.name = name[0].name;
                suvr.myDescription = name[0].myDescription;
            }else{
                let name = suvr.i18n.filter(i => suvr.languages.some( l => l.language == i.language && l.enable));
                if(name.length > 0){
                    suvr.name = name[0].name;
                    suvr.myDescription = name[0].myDescription;
                }
            }

            suvr.editable = true;
            if(new Date(suvr.deadline) < new Date()) suvr.editable = false;
            else if(!suvr.reEdit && suvr.sent) suvr.editable = false;
        }
    })


    $scope.time = function(time){
        let options: Intl.DateTimeFormatOptions = {year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric"};
        return(new Intl.DateTimeFormat(navigator.language, options).format(time*1000));
    }

    $scope.mailView = function(mail){
        var mailUrl = "/api/mail/get/" + teamId + "/" + token + "/" + mail.mailId;
        $http.get<{html?:string}>(mailUrl).then(function (response) {
            var html = response.data.html || "";
            var subject = mail.subject || "";
            var time = $scope.time(mail.time);

            var modalHtml = 
                '<div class="premium-modal-wrapper">' +
                    '<button id="premium-close-btn" class="btn-header-close"><i class="fas fa-times"></i></button>' +
                    '<div class="modal-header-section">' +
                        '<div class="modal-icon-box"><i class="fas fa-envelope-open-text"></i></div>' +
                        '<div class="modal-title-area">' +
                            '<div class="modal-subject-text">' + subject + '</div>' +
                            '<div class="modal-meta-line">' +
                                '<span>' + time + '</span>' +
                            '</div>' +
                        '</div>' +
                    '</div>' +
                    '<div class="modal-content-wrapper">' +
                        '<div class="mail-body-text">' + html + '</div>' + 
                    '</div>' +
                '</div>';

            var closeAction = function() {
                if (typeof Swal !== 'undefined' && Swal.close) Swal.close();
                else if (typeof swal !== 'undefined' && swal.close) swal.close();
            };

            Swal.fire({
                html: modalHtml,
                width: "1100px",
                showConfirmButton: false,
                customClass: 'premium-modal-popup-fix',
                onOpen: function() {
                    var btn = document.getElementById('premium-close-btn');
                    if (btn) btn.onclick = closeAction;
                },
                didOpen: function() {
                    var btn = document.getElementById('premium-close-btn');
                    if (btn) btn.onclick = closeAction;
                }
            })
        }, function (response: BrowserHttpError) {
            Toast.fire({
                type: 'error',
                title: "Error: " + response.statusText,
                html: response.data.msg
            })
        })
    }

    function compositeColor(code:string, alpha:number) {
        const colorCode = parseInt(code, 16) * alpha + 255 * (1 - alpha);
        return Math.floor(colorCode).toString(16);
    }
      
    function convertToPaleColor(colorCode:string, alpha:number) {
        const codes = [colorCode.slice(0, 2), colorCode.slice(2, 4), colorCode.slice(4, 6)];
        return codes.map(code => compositeColor(code, alpha)).join("");
    }

    $scope.editableColour = function(colour, editable){
        if(editable) return {'background-color': `#${colour}`};
        return {'background-color': `#${convertToPaleColor(colour, 0.8)}`};
    }

    
}])

// Type-only file boundary; the asset builder retains classic-script globals.
export {};
